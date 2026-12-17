import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  ExamAttemptStatus,
  ExamProctorEventType,
  ExamQuestionType,
  Prisma,
  UserAccountStatus,
  UserRole,
  type Exam,
  type ExamAnswer,
  type ExamAttempt,
  type ExamQuestion,
  type User,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ProctorEventDto, SaveAnswerDto } from './dto/exam.dto';
import {
  AttemptDto,
  AttemptQuestionDto,
  AttemptSummaryDto,
  ProctorEventResultDto,
  StudentExamDto,
} from './dto/exam.dto';
import { readAnswerKey, readOptions } from './exams.service';

type AttemptWithExam = ExamAttempt & {
  exam: Exam & {
    questions: ExamQuestion[];
    course: { instructorId: string };
  };
  answers: ExamAnswer[];
  events?: Array<{
    id: string;
    type: ExamProctorEventType;
    metadata: Prisma.JsonValue | null;
    createdAt: Date;
  }>;
  student?: { id: string; name: string; email: string };
};

@Injectable()
export class ExamAttemptsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublishedForStudent(user: User, courseId: string): Promise<StudentExamDto[]> {
    this.assertActiveStudent(user);
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!course) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course not found',
      });
    }
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: user.id, courseId } },
      select: { status: true },
    });
    if (!enrollment || enrollment.status === EnrollmentStatus.CANCELLED) {
      throw new ForbiddenException({
        code: 'NOT_ENROLLED',
        message: 'Enroll in this course before viewing exams',
      });
    }

    const exams = await this.prisma.exam.findMany({
      where: { courseId, isPublished: true },
      orderBy: { createdAt: 'asc' },
      include: {
        _count: { select: { questions: true } },
        attempts: {
          where: { studentId: user.id },
          select: { id: true, status: true, scorePercent: true },
        },
      },
    });

    return exams.map((exam) => {
      const scores = exam.attempts
        .map((attempt) => decimalToNumber(attempt.scorePercent))
        .filter((score): score is number => score != null);
      const inProgress = exam.attempts.find(
        (attempt) => attempt.status === ExamAttemptStatus.IN_PROGRESS,
      );
      return {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        opensAt: exam.opensAt?.toISOString() ?? null,
        closesAt: exam.closesAt?.toISOString() ?? null,
        proctorMeetingUrl: exam.proctorMeetingUrl,
        oneQuestionAtATime: exam.oneQuestionAtATime,
        requireFullscreen: exam.requireFullscreen,
        maxFocusLosses: exam.maxFocusLosses,
        maxAttempts: exam.maxAttempts,
        passingScorePercent: exam.passingScorePercent,
        questionCount: exam._count.questions,
        attemptsUsed: exam.attempts.length,
        inProgressAttemptId: inProgress?.id ?? null,
        bestScorePercent: scores.length > 0 ? Math.max(...scores) : null,
      };
    });
  }

  async start(user: User, examId: string): Promise<AttemptDto> {
    this.assertActiveStudent(user);
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        questions: { orderBy: { position: 'asc' }, select: { id: true } },
      },
    });
    if (!exam || !exam.isPublished) {
      throw new NotFoundException({
        code: 'EXAM_NOT_FOUND',
        message: 'Exam not found',
      });
    }
    const now = new Date();
    if (exam.opensAt && now < exam.opensAt) {
      throw new ConflictException({
        code: 'EXAM_NOT_OPEN',
        message: 'This exam is not open yet',
      });
    }
    if (exam.closesAt && now > exam.closesAt) {
      throw new ConflictException({
        code: 'EXAM_CLOSED',
        message: 'This exam is closed',
      });
    }
    if (exam.questions.length === 0) {
      throw new ConflictException({
        code: 'EXAM_HAS_NO_QUESTIONS',
        message: 'This exam has no questions yet',
      });
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: user.id, courseId: exam.courseId } },
    });
    if (!enrollment || enrollment.status === EnrollmentStatus.CANCELLED) {
      throw new ForbiddenException({
        code: 'NOT_ENROLLED',
        message: 'Enroll in this course before starting the exam',
      });
    }

    const inProgress = await this.prisma.examAttempt.findFirst({
      where: {
        examId,
        studentId: user.id,
        status: ExamAttemptStatus.IN_PROGRESS,
      },
      orderBy: { startedAt: 'desc' },
    });
    if (inProgress) {
      if (inProgress.expiresAt.getTime() <= now.getTime()) {
        await this.finalize(inProgress.id);
      } else {
        return this.getForStudent(user, inProgress.id);
      }
    }

    const used = await this.prisma.examAttempt.count({
      where: { examId, studentId: user.id },
    });
    if (used >= exam.maxAttempts) {
      throw new ConflictException({
        code: 'MAX_ATTEMPTS_REACHED',
        message: 'You have used every attempt for this exam',
      });
    }

    const ids = exam.questions.map((question) => question.id);
    const order = exam.shuffleQuestions ? shuffle(ids) : ids;
    const startedAt = new Date();
    const created = await this.prisma.examAttempt.create({
      data: {
        examId,
        studentId: user.id,
        enrollmentId: enrollment.id,
        status: ExamAttemptStatus.IN_PROGRESS,
        startedAt,
        expiresAt: new Date(startedAt.getTime() + exam.durationMinutes * 60_000),
        questionOrder: order,
      },
    });
    return this.getForStudent(user, created.id);
  }

  async getAttempt(user: User, attemptId: string): Promise<AttemptDto> {
    const attempt = await this.loadAttempt(attemptId);
    if (!attempt || !this.canRead(user, attempt)) {
      throw new NotFoundException({
        code: 'ATTEMPT_NOT_FOUND',
        message: 'Exam attempt not found',
      });
    }
    if (
      attempt.status === ExamAttemptStatus.IN_PROGRESS &&
      attempt.expiresAt.getTime() <= Date.now()
    ) {
      await this.finalize(attempt.id);
      const refreshed = await this.loadAttempt(attemptId);
      if (!refreshed) {
        throw new NotFoundException({
          code: 'ATTEMPT_NOT_FOUND',
          message: 'Exam attempt not found',
        });
      }
      return this.toAttemptDto(refreshed, this.reviewAudience(user, refreshed));
    }
    return this.toAttemptDto(attempt, this.reviewAudience(user, attempt));
  }

  async saveAnswer(user: User, attemptId: string, dto: SaveAnswerDto): Promise<{ saved: true }> {
    this.assertActiveStudent(user);
    const attempt = await this.loadOwnedInProgress(user, attemptId);
    const question = attempt.exam.questions.find((item) => item.id === dto.questionId);
    if (!question) {
      throw new NotFoundException({
        code: 'QUESTION_NOT_FOUND',
        message: 'Question not found on this attempt',
      });
    }
    await this.prisma.examAnswer.upsert({
      where: {
        attemptId_questionId: { attemptId, questionId: dto.questionId },
      },
      create: {
        attemptId,
        questionId: dto.questionId,
        response: dto.response,
      },
      update: { response: dto.response },
    });
    return { saved: true };
  }

  async submit(user: User, attemptId: string): Promise<AttemptDto> {
    this.assertActiveStudent(user);
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      select: { id: true, studentId: true, status: true },
    });
    if (!attempt || attempt.studentId !== user.id) {
      throw new NotFoundException({
        code: 'ATTEMPT_NOT_FOUND',
        message: 'Exam attempt not found',
      });
    }
    if (attempt.status === ExamAttemptStatus.INVALIDATED) {
      throw new ConflictException({
        code: 'ATTEMPT_INVALIDATED',
        message: 'This attempt was invalidated and cannot be submitted',
      });
    }
    if (attempt.status === ExamAttemptStatus.IN_PROGRESS) {
      await this.finalize(attempt.id);
    }
    return this.getForStudent(user, attempt.id);
  }

  async recordProctorEvent(
    user: User,
    attemptId: string,
    dto: ProctorEventDto,
  ): Promise<ProctorEventResultDto> {
    this.assertActiveStudent(user);
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: { exam: { select: { maxFocusLosses: true } } },
    });
    if (!attempt || attempt.studentId !== user.id) {
      throw new NotFoundException({
        code: 'ATTEMPT_NOT_FOUND',
        message: 'Exam attempt not found',
      });
    }
    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
      throw new ConflictException({
        code: 'ATTEMPT_NOT_IN_PROGRESS',
        message: 'Proctor events are only recorded during an in-progress attempt',
      });
    }
    if (attempt.expiresAt.getTime() <= Date.now()) {
      await this.finalize(attempt.id);
      throw new ConflictException({
        code: 'ATTEMPT_EXPIRED',
        message: 'This attempt has expired',
      });
    }

    const metadata = cleanMetadata(dto.metadata);
    const counter =
      dto.type === ExamProctorEventType.FOCUS_LOSS
        ? 'focusLossCount'
        : dto.type === ExamProctorEventType.TAB_SWITCH
          ? 'tabSwitchCount'
          : dto.type === ExamProctorEventType.FULLSCREEN_EXIT
            ? 'fullscreenExitCount'
            : null;

    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.examAttempt.updateMany({
        where: { id: attemptId, status: ExamAttemptStatus.IN_PROGRESS },
        data: {
          ...(counter ? { [counter]: { increment: 1 } } : {}),
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'ATTEMPT_NOT_IN_PROGRESS',
          message: 'Proctor events are only recorded during an in-progress attempt',
        });
      }
      await tx.examProctorEvent.create({
        data: {
          attemptId,
          type: dto.type,
          ...(metadata !== undefined ? { metadata } : {}),
        },
      });
      const row = await tx.examAttempt.findUniqueOrThrow({ where: { id: attemptId } });
      let status = row.status;
      if (
        dto.type === ExamProctorEventType.FOCUS_LOSS &&
        row.focusLossCount > attempt.exam.maxFocusLosses
      ) {
        const invalidated = await tx.examAttempt.updateMany({
          where: { id: attemptId, status: ExamAttemptStatus.IN_PROGRESS },
          data: { status: ExamAttemptStatus.INVALIDATED },
        });
        if (invalidated.count === 1) {
          status = ExamAttemptStatus.INVALIDATED;
        }
      }
      return { ...row, status };
    });

    return {
      id: updated.id,
      status: updated.status,
      focusLossCount: updated.focusLossCount,
      tabSwitchCount: updated.tabSwitchCount,
      fullscreenExitCount: updated.fullscreenExitCount,
      invalidated: updated.status === ExamAttemptStatus.INVALIDATED,
    };
  }

  async listForInstructor(user: User, examId: string): Promise<AttemptSummaryDto[]> {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: { course: { select: { instructorId: true } } },
    });
    if (!exam || exam.course.instructorId !== user.id || user.role !== UserRole.INSTRUCTOR) {
      throw new NotFoundException({
        code: 'EXAM_NOT_FOUND',
        message: 'Exam not found',
      });
    }
    const rows = await this.prisma.examAttempt.findMany({
      where: { examId },
      include: {
        student: { select: { id: true, name: true, email: true } },
        _count: { select: { events: true } },
      },
      orderBy: { startedAt: 'desc' },
    });
    return rows.map((row) => ({
      id: row.id,
      studentId: row.studentId,
      studentName: row.student.name,
      studentEmail: row.student.email,
      status: row.status,
      startedAt: row.startedAt.toISOString(),
      submittedAt: row.submittedAt?.toISOString() ?? null,
      expiresAt: row.expiresAt.toISOString(),
      scorePercent: decimalToNumber(row.scorePercent),
      focusLossCount: row.focusLossCount,
      tabSwitchCount: row.tabSwitchCount,
      fullscreenExitCount: row.fullscreenExitCount,
      eventCount: row._count.events,
    }));
  }

  private async getForStudent(user: User, attemptId: string): Promise<AttemptDto> {
    const attempt = await this.loadAttempt(attemptId);
    if (!attempt || attempt.studentId !== user.id) {
      throw new NotFoundException({
        code: 'ATTEMPT_NOT_FOUND',
        message: 'Exam attempt not found',
      });
    }
    return this.toAttemptDto(attempt, false);
  }

  private async loadOwnedInProgress(user: User, attemptId: string): Promise<AttemptWithExam> {
    const attempt = await this.loadAttempt(attemptId);
    if (!attempt || attempt.studentId !== user.id) {
      throw new NotFoundException({
        code: 'ATTEMPT_NOT_FOUND',
        message: 'Exam attempt not found',
      });
    }
    if (attempt.status === ExamAttemptStatus.INVALIDATED) {
      throw new ConflictException({
        code: 'ATTEMPT_INVALIDATED',
        message: 'This attempt was invalidated',
      });
    }
    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
      throw new ConflictException({
        code: 'ATTEMPT_NOT_IN_PROGRESS',
        message: 'Answers can only be saved while the attempt is in progress',
      });
    }
    if (attempt.expiresAt.getTime() <= Date.now()) {
      await this.finalize(attempt.id);
      throw new ConflictException({
        code: 'ATTEMPT_EXPIRED',
        message: 'This attempt has expired',
      });
    }
    return attempt;
  }

  private async finalize(attemptId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const attempt = await tx.examAttempt.findUnique({
        where: { id: attemptId },
        include: {
          answers: true,
          exam: { include: { questions: true } },
        },
      });
      if (!attempt || attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
        return;
      }
      let earned = 0;
      let total = 0;
      for (const question of attempt.exam.questions) {
        total += question.points;
        const answer = attempt.answers.find((item) => item.questionId === question.id);
        const correct = answer ? isCorrect(question, answer.response) : false;
        const pointsEarned = correct ? question.points : 0;
        earned += pointsEarned;
        if (answer) {
          await tx.examAnswer.update({
            where: { id: answer.id },
            data: { isCorrect: correct, pointsEarned },
          });
        }
      }
      const scorePercent = total === 0 ? 0 : Math.round((earned / total) * 10000) / 100;
      await tx.examAttempt.updateMany({
        where: { id: attemptId, status: ExamAttemptStatus.IN_PROGRESS },
        data: {
          status: ExamAttemptStatus.SUBMITTED,
          submittedAt: new Date(),
          scorePercent,
        },
      });
    });
  }

  private async loadAttempt(attemptId: string): Promise<AttemptWithExam | null> {
    return this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        answers: true,
        events: { orderBy: { createdAt: 'asc' } },
        exam: {
          include: {
            questions: { orderBy: { position: 'asc' } },
            course: { select: { instructorId: true } },
          },
        },
      },
    });
  }

  private canRead(user: User, attempt: AttemptWithExam): boolean {
    return (
      user.role === UserRole.ADMIN ||
      attempt.studentId === user.id ||
      attempt.exam.course.instructorId === user.id
    );
  }

  private reviewAudience(user: User, attempt: AttemptWithExam): boolean {
    return user.role === UserRole.ADMIN || attempt.exam.course.instructorId === user.id;
  }

  private toAttemptDto(attempt: AttemptWithExam, includeKey: boolean): AttemptDto {
    const score = decimalToNumber(attempt.scorePercent);
    const order = readOrder(
      attempt.questionOrder,
      attempt.exam.questions.map((question) => question.id),
    );
    const byId = new Map(attempt.exam.questions.map((question) => [question.id, question]));
    const answers = new Map(attempt.answers.map((answer) => [answer.questionId, answer]));
    const questions: AttemptQuestionDto[] = [];
    for (const id of order) {
      const question = byId.get(id);
      if (!question) continue;
      const answer = answers.get(question.id);
      const item: AttemptQuestionDto = {
        id: question.id,
        type: question.type,
        prompt: question.prompt,
        options: readOptions(question.options),
        points: question.points,
        position: question.position,
        response: answer ? readAnswerKey(answer.response) : null,
      };
      if (includeKey) {
        item.isCorrect = answer?.isCorrect ?? null;
        item.pointsEarned = answer?.pointsEarned ?? null;
        item.correctAnswer = readAnswerKey(question.correctAnswer);
      }
      questions.push(item);
    }

    const dto: AttemptDto = {
      id: attempt.id,
      examId: attempt.examId,
      studentId: attempt.studentId,
      status: attempt.status,
      startedAt: attempt.startedAt.toISOString(),
      expiresAt: attempt.expiresAt.toISOString(),
      submittedAt: attempt.submittedAt?.toISOString() ?? null,
      scorePercent: score,
      passed:
        attempt.status === ExamAttemptStatus.SUBMITTED && score != null
          ? score >= attempt.exam.passingScorePercent
          : null,
      focusLossCount: attempt.focusLossCount,
      tabSwitchCount: attempt.tabSwitchCount,
      fullscreenExitCount: attempt.fullscreenExitCount,
      examTitle: attempt.exam.title,
      proctorMeetingUrl: attempt.exam.proctorMeetingUrl,
      oneQuestionAtATime: attempt.exam.oneQuestionAtATime,
      requireFullscreen: attempt.exam.requireFullscreen,
      maxFocusLosses: attempt.exam.maxFocusLosses,
      passingScorePercent: attempt.exam.passingScorePercent,
      questions,
    };
    if (includeKey) {
      dto.events = (attempt.events ?? []).map((event) => ({
        id: event.id,
        type: event.type,
        metadata: event.metadata,
        createdAt: event.createdAt.toISOString(),
      }));
    }
    return dto;
  }

  private assertActiveStudent(user: User): void {
    if (user.role !== UserRole.STUDENT) {
      throw new ForbiddenException({
        code: 'STUDENT_ROLE_REQUIRED',
        message: 'Only students can take exams',
      });
    }
    if (user.status !== UserAccountStatus.ACTIVE) {
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account is not allowed to take exams',
      });
    }
  }
}

function decimalToNumber(value: { toString(): string } | null | undefined): number | null {
  if (value == null) return null;
  const numeric = Number(value.toString());
  return Number.isFinite(numeric) ? numeric : null;
}

function readOrder(value: Prisma.JsonValue | null, fallback: string[]): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    return fallback;
  }
  const ids = value as string[];
  const known = new Set(fallback);
  const ordered = ids.filter((id) => known.has(id));
  for (const id of fallback) {
    if (!ordered.includes(id)) ordered.push(id);
  }
  return ordered;
}

function shuffle(ids: string[]): string[] {
  const copy = [...ids];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    const current = copy[index]!;
    copy[index] = copy[swap]!;
    copy[swap] = current;
  }
  return copy;
}

export function isCorrect(question: ExamQuestion, response: Prisma.JsonValue): boolean {
  if (question.type === ExamQuestionType.TRUE_FALSE) {
    const expected = asBoolean(question.correctAnswer);
    const given = asBoolean(response);
    return expected != null && given != null && expected === given;
  }
  const expected = typeof question.correctAnswer === 'string' ? question.correctAnswer : '';
  const given = typeof response === 'string' ? response : '';
  if (question.type === ExamQuestionType.SHORT_ANSWER) {
    return expected.trim().toLowerCase() === given.trim().toLowerCase();
  }
  return expected === given;
}

function asBoolean(value: Prisma.JsonValue): boolean | null {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return null;
}

function cleanMetadata(value: unknown): Prisma.InputJsonValue | undefined {
  if (value == null) return undefined;
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException({
      code: 'INVALID_PROCTOR_METADATA',
      message: 'metadata must be an object',
    });
  }
  const encoded = JSON.stringify(value);
  if (encoded.length > 2000) {
    throw new BadRequestException({
      code: 'INVALID_PROCTOR_METADATA',
      message: 'metadata is too large',
    });
  }
  return JSON.parse(encoded) as Prisma.InputJsonValue;
}
