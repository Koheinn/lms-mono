import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CourseStatus,
  ExamQuestionType,
  Prisma,
  UserRole,
  type Exam,
  type ExamQuestion,
  type User,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateExamDto, UpdateExamDto } from './dto/exam.dto';
import type { CreateQuestionDto, UpdateQuestionDto } from './dto/exam.dto';
import { ExamDto, ExamQuestionDto } from './dto/exam.dto';

const MANAGEABLE: CourseStatus[] = [
  CourseStatus.DRAFT,
  CourseStatus.REJECTED,
  CourseStatus.PUBLISHED,
];

type NormalizedQuestion = {
  type: ExamQuestionType;
  prompt: string;
  options: Prisma.InputJsonValue | typeof Prisma.JsonNull;
  correctAnswer: Prisma.InputJsonValue;
  points: number;
};

@Injectable()
export class ExamsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForCourse(user: User, courseId: string): Promise<ExamDto[]> {
    await this.requireManageableCourse(user, courseId);
    const rows = await this.prisma.exam.findMany({
      where: { courseId },
      include: { questions: { orderBy: { position: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.toManageDto(row));
  }

  async create(user: User, courseId: string, dto: CreateExamDto): Promise<ExamDto> {
    await this.requireManageableCourse(user, courseId);
    this.assertWindow(dto.opensAt, dto.closesAt);
    const created = await this.prisma.exam.create({
      data: {
        courseId,
        title: dto.title.trim(),
        description: this.nullableText(dto.description),
        durationMinutes: dto.durationMinutes,
        opensAt: dto.opensAt ?? null,
        closesAt: dto.closesAt ?? null,
        proctorMeetingUrl: this.nullableText(dto.proctorMeetingUrl),
        shuffleQuestions: dto.shuffleQuestions ?? true,
        oneQuestionAtATime: dto.oneQuestionAtATime ?? true,
        requireFullscreen: dto.requireFullscreen ?? true,
        maxFocusLosses: dto.maxFocusLosses ?? 3,
        maxAttempts: dto.maxAttempts ?? 1,
        passingScorePercent: dto.passingScorePercent ?? 60,
        isPublished: dto.isPublished ?? false,
      },
      include: { questions: { orderBy: { position: 'asc' } } },
    });
    return this.toManageDto(created);
  }

  async getOne(user: User, examId: string): Promise<ExamDto> {
    const exam = await this.requireManageableExam(user, examId);
    return this.toManageDto(exam);
  }

  async update(user: User, examId: string, dto: UpdateExamDto): Promise<ExamDto> {
    const existing = await this.requireManageableExam(user, examId);
    const data: Prisma.ExamUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.description !== undefined) data.description = this.nullableText(dto.description);
    if (dto.durationMinutes !== undefined) data.durationMinutes = dto.durationMinutes;
    if (dto.opensAt !== undefined) data.opensAt = dto.opensAt;
    if (dto.closesAt !== undefined) data.closesAt = dto.closesAt;
    if (dto.proctorMeetingUrl !== undefined) {
      data.proctorMeetingUrl = this.nullableText(dto.proctorMeetingUrl);
    }
    if (dto.shuffleQuestions !== undefined) data.shuffleQuestions = dto.shuffleQuestions;
    if (dto.oneQuestionAtATime !== undefined) data.oneQuestionAtATime = dto.oneQuestionAtATime;
    if (dto.requireFullscreen !== undefined) data.requireFullscreen = dto.requireFullscreen;
    if (dto.maxFocusLosses !== undefined) data.maxFocusLosses = dto.maxFocusLosses;
    if (dto.maxAttempts !== undefined) data.maxAttempts = dto.maxAttempts;
    if (dto.passingScorePercent !== undefined) data.passingScorePercent = dto.passingScorePercent;
    if (dto.isPublished !== undefined) data.isPublished = dto.isPublished;
    if (Object.keys(data).length === 0) {
      throw new BadRequestException({
        code: 'NO_UPDATABLE_FIELDS',
        message: 'No updatable exam fields were provided',
      });
    }
    const opensAt = dto.opensAt !== undefined ? dto.opensAt : existing.opensAt;
    const closesAt = dto.closesAt !== undefined ? dto.closesAt : existing.closesAt;
    this.assertWindow(opensAt, closesAt);

    const updated = await this.prisma.exam.update({
      where: { id: examId },
      data,
      include: { questions: { orderBy: { position: 'asc' } } },
    });
    return this.toManageDto(updated);
  }

  async remove(user: User, examId: string): Promise<void> {
    await this.requireManageableExam(user, examId);
    await this.prisma.exam.delete({ where: { id: examId } });
  }

  async addQuestion(user: User, examId: string, dto: CreateQuestionDto): Promise<ExamQuestionDto> {
    await this.requireManageableExam(user, examId);
    const normalized = normalizeQuestion(dto);
    const created = await this.prisma.$transaction(async (tx) => {
      const last = await tx.examQuestion.findFirst({
        where: { examId },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      return tx.examQuestion.create({
        data: {
          examId,
          type: normalized.type,
          prompt: normalized.prompt,
          options: normalized.options,
          correctAnswer: normalized.correctAnswer,
          points: normalized.points,
          position: (last?.position ?? 0) + 1,
        },
      });
    });
    return toQuestionDto(created, true);
  }

  async updateQuestion(
    user: User,
    examId: string,
    questionId: string,
    dto: UpdateQuestionDto,
  ): Promise<ExamQuestionDto> {
    await this.requireManageableExam(user, examId);
    const existing = await this.prisma.examQuestion.findUnique({ where: { id: questionId } });
    if (!existing || existing.examId !== examId) {
      throw new NotFoundException({
        code: 'QUESTION_NOT_FOUND',
        message: 'Question not found',
      });
    }
    const normalized = normalizeQuestion({
      type: dto.type ?? existing.type,
      prompt: dto.prompt ?? existing.prompt,
      options: dto.options ?? readOptions(existing.options),
      correctAnswer:
        dto.correctAnswer ?? (existing.correctAnswer as string | boolean),
      points: dto.points ?? existing.points,
    });
    const updated = await this.prisma.examQuestion.update({
      where: { id: questionId },
      data: {
        type: normalized.type,
        prompt: normalized.prompt,
        options: normalized.options,
        correctAnswer: normalized.correctAnswer,
        points: normalized.points,
      },
    });
    return toQuestionDto(updated, true);
  }

  async removeQuestion(user: User, examId: string, questionId: string): Promise<void> {
    await this.requireManageableExam(user, examId);
    const existing = await this.prisma.examQuestion.findUnique({ where: { id: questionId } });
    if (!existing || existing.examId !== examId) {
      throw new NotFoundException({
        code: 'QUESTION_NOT_FOUND',
        message: 'Question not found',
      });
    }
    await this.prisma.examQuestion.delete({ where: { id: questionId } });
  }

  async reorderQuestions(user: User, examId: string, questionIds: string[]): Promise<ExamDto> {
    const exam = await this.requireManageableExam(user, examId);
    const existingIds = exam.questions.map((question) => question.id);
    if (questionIds.length !== existingIds.length) {
      throw new BadRequestException({
        code: 'INVALID_REORDER',
        message: 'Reorder must include every question exactly once',
      });
    }
    const existing = new Set(existingIds);
    const seen = new Set<string>();
    for (const id of questionIds) {
      if (!existing.has(id) || seen.has(id)) {
        throw new BadRequestException({
          code: 'INVALID_REORDER',
          message: 'Reorder must include every question exactly once',
        });
      }
      seen.add(id);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      for (let index = 0; index < questionIds.length; index += 1) {
        await tx.examQuestion.update({
          where: { id: questionIds[index] },
          data: { position: -(index + 1) },
        });
      }
      for (let index = 0; index < questionIds.length; index += 1) {
        await tx.examQuestion.update({
          where: { id: questionIds[index] },
          data: { position: index + 1 },
        });
      }
      return tx.exam.findUniqueOrThrow({
        where: { id: examId },
        include: { questions: { orderBy: { position: 'asc' } } },
      });
    });
    return this.toManageDto(updated);
  }

  async listForAdmin(courseId: string): Promise<ExamDto[]> {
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
    const rows = await this.prisma.exam.findMany({
      where: { courseId },
      include: { questions: { orderBy: { position: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.toManageDto(row));
  }

  private async requireManageableCourse(user: User, courseId: string) {
    if (user.role !== UserRole.INSTRUCTOR) {
      throw new ForbiddenException({
        code: 'INSTRUCTOR_ROLE_REQUIRED',
        message: 'Only instructors can manage exams',
      });
    }
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, instructorId: true, status: true },
    });
    if (!course || course.instructorId !== user.id) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course not found',
      });
    }
    if (!MANAGEABLE.includes(course.status)) {
      throw new ConflictException({
        code: 'COURSE_NOT_EDITABLE',
        message: 'Exams can be managed on draft, rejected, or published courses',
      });
    }
    return course;
  }

  private async requireManageableExam(user: User, examId: string) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        questions: { orderBy: { position: 'asc' } },
        course: { select: { id: true, instructorId: true, status: true } },
      },
    });
    if (!exam || exam.course.instructorId !== user.id || user.role !== UserRole.INSTRUCTOR) {
      throw new NotFoundException({
        code: 'EXAM_NOT_FOUND',
        message: 'Exam not found',
      });
    }
    if (!MANAGEABLE.includes(exam.course.status)) {
      throw new ConflictException({
        code: 'COURSE_NOT_EDITABLE',
        message: 'Exams can be managed on draft, rejected, or published courses',
      });
    }
    return exam;
  }

  private toManageDto(
    exam: Exam & { questions?: ExamQuestion[] },
  ): ExamDto {
    const questions = (exam.questions ?? []).map((question) => toQuestionDto(question, true));
    return {
      id: exam.id,
      courseId: exam.courseId,
      title: exam.title,
      description: exam.description,
      durationMinutes: exam.durationMinutes,
      opensAt: exam.opensAt?.toISOString() ?? null,
      closesAt: exam.closesAt?.toISOString() ?? null,
      proctorMeetingUrl: exam.proctorMeetingUrl,
      shuffleQuestions: exam.shuffleQuestions,
      oneQuestionAtATime: exam.oneQuestionAtATime,
      requireFullscreen: exam.requireFullscreen,
      maxFocusLosses: exam.maxFocusLosses,
      maxAttempts: exam.maxAttempts,
      passingScorePercent: exam.passingScorePercent,
      isPublished: exam.isPublished,
      questionCount: questions.length,
      questions,
      createdAt: exam.createdAt.toISOString(),
      updatedAt: exam.updatedAt.toISOString(),
    };
  }

  private nullableText(value: string | null | undefined): string | null {
    if (value == null) return null;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }

  private assertWindow(opensAt?: Date | null, closesAt?: Date | null): void {
    if (opensAt && closesAt && opensAt.getTime() >= closesAt.getTime()) {
      throw new BadRequestException({
        code: 'INVALID_EXAM_WINDOW',
        message: 'opensAt must be earlier than closesAt',
      });
    }
  }
}

export function readOptions(value: Prisma.JsonValue | null): string[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((item): item is string => typeof item === 'string');
}

export function readAnswerKey(value: Prisma.JsonValue): string | boolean | null {
  if (typeof value === 'boolean' || typeof value === 'string') return value;
  return null;
}

export function toQuestionDto(question: ExamQuestion, includeKey: boolean): ExamQuestionDto {
  const dto: ExamQuestionDto = {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    options: readOptions(question.options),
    points: question.points,
    position: question.position,
  };
  if (includeKey) {
    dto.correctAnswer = readAnswerKey(question.correctAnswer);
  }
  return dto;
}

export function normalizeQuestion(input: {
  type: ExamQuestionType;
  prompt: string;
  options?: string[] | null;
  correctAnswer: string | boolean;
  points?: number;
}): NormalizedQuestion {
  const prompt = input.prompt.trim();
  if (prompt.length < 3) {
    throw new BadRequestException({
      code: 'INVALID_QUESTION',
      message: 'Prompt must be at least 3 characters',
    });
  }
  const points = input.points ?? 1;
  if (input.type === ExamQuestionType.MULTIPLE_CHOICE) {
    const options = (input.options ?? []).map((option) => option.trim()).filter(Boolean);
    if (options.length < 2 || options.length > 8) {
      throw new BadRequestException({
        code: 'INVALID_QUESTION',
        message: 'Multiple choice questions need 2 to 8 options',
      });
    }
    if (new Set(options).size !== options.length) {
      throw new BadRequestException({
        code: 'INVALID_QUESTION',
        message: 'Multiple choice options must be unique',
      });
    }
    if (typeof input.correctAnswer !== 'string' || !options.includes(input.correctAnswer.trim())) {
      throw new BadRequestException({
        code: 'INVALID_QUESTION',
        message: 'The correct answer must match one of the options',
      });
    }
    return {
      type: input.type,
      prompt,
      options,
      correctAnswer: input.correctAnswer.trim(),
      points,
    };
  }
  if (input.type === ExamQuestionType.TRUE_FALSE) {
    if (typeof input.correctAnswer !== 'boolean') {
      throw new BadRequestException({
        code: 'INVALID_QUESTION',
        message: 'True/false questions need a boolean correct answer',
      });
    }
    return {
      type: input.type,
      prompt,
      options: ['True', 'False'],
      correctAnswer: input.correctAnswer,
      points,
    };
  }
  if (typeof input.correctAnswer !== 'string' || !input.correctAnswer.trim()) {
    throw new BadRequestException({
      code: 'INVALID_QUESTION',
      message: 'Short answer questions need a text answer key',
    });
  }
  return {
    type: ExamQuestionType.SHORT_ANSWER,
    prompt,
    options: Prisma.JsonNull,
    correctAnswer: input.correctAnswer.trim(),
    points,
  };
}
