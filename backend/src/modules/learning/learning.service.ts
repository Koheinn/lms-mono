import { Injectable, NotFoundException } from '@nestjs/common';
import {
  EnrollmentStatus,
  type Enrollment,
  type Prisma,
  type User,
} from '@prisma/client';
import type { PaginatedResult } from '../../common/dto/pagination-query.dto';
import { paginateMeta, paginationArgs } from '../../common/dto/pagination-query.dto';
import { isUniqueViolation } from '../../common/utils/prisma-error.util';
import { PrismaService } from '../../prisma/prisma.service';
import type { CourseProgressDto, LearningSummaryDto } from './dto/learning.dto';

type OpenEnrollment = Enrollment;

@Injectable()
export class LearningService {
  constructor(private readonly prisma: PrismaService) {}

  async listMine(
    user: User,
    page?: number,
    pageSize?: number,
  ): Promise<PaginatedResult<LearningSummaryDto>> {
    const paging = paginationArgs(page, pageSize);
    const where: Prisma.EnrollmentWhereInput = {
      studentId: user.id,
      status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
    };

    const [totalItems, enrollments] = await this.prisma.$transaction([
      this.prisma.enrollment.count({ where }),
      this.prisma.enrollment.findMany({
        where,
        include: {
          course: {
            select: { id: true, title: true, slug: true, thumbnailUrl: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
        skip: paging.skip,
        take: paging.take,
      }),
    ]);

    const courseIds = enrollments.map((enrollment) => enrollment.courseId);
    const enrollmentIds = enrollments.map((enrollment) => enrollment.id);
    const totals = await this.lessonTotals(courseIds);
    const completed = await this.completedCounts(enrollmentIds);

    return {
      data: enrollments.map((enrollment) => {
        const lessonsTotal = totals.get(enrollment.courseId) ?? 0;
        const lessonsCompleted = completed.get(enrollment.id) ?? 0;
        return {
          enrollmentId: enrollment.id,
          course: enrollment.course,
          status: enrollment.status,
          enrolledAt: enrollment.enrolledAt.toISOString(),
          completedAt: enrollment.completedAt?.toISOString() ?? null,
          lessonsTotal,
          lessonsCompleted,
          percentComplete: percent(lessonsCompleted, lessonsTotal),
        };
      }),
      meta: paginateMeta(totalItems, paging.page, paging.pageSize),
    };
  }

  async getCourseProgress(user: User, courseId: string): Promise<CourseProgressDto> {
    const enrollment = await this.requireOpenEnrollment(user.id, courseId);
    return this.buildProgress(enrollment);
  }

  async completeLesson(
    user: User,
    courseId: string,
    lessonId: string,
  ): Promise<CourseProgressDto> {
    const enrollment = await this.requireOpenEnrollment(user.id, courseId);
    await this.requireLessonInCourse(lessonId, courseId);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.lessonProgress.findUnique({
        where: {
          enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId },
        },
      });

      if (!existing?.isCompleted) {
        if (existing) {
          await tx.lessonProgress.update({
            where: { id: existing.id },
            data: { isCompleted: true, completedAt: now, lastAccessedAt: now },
          });
        } else {
          try {
            await tx.lessonProgress.create({
              data: {
                enrollmentId: enrollment.id,
                lessonId,
                isCompleted: true,
                completedAt: now,
                lastAccessedAt: now,
              },
            });
          } catch (error) {
            if (!isUniqueViolation(error)) {
              throw error;
            }
            await tx.lessonProgress.update({
              where: {
                enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId },
              },
              data: { isCompleted: true, completedAt: now, lastAccessedAt: now },
            });
          }
        }
      }

      await this.syncCourseCompletion(tx, enrollment.id, courseId, now);
    });

    return this.buildProgress(
      await this.requireOpenEnrollment(user.id, courseId),
    );
  }

  async uncompleteLesson(
    user: User,
    courseId: string,
    lessonId: string,
  ): Promise<CourseProgressDto> {
    const enrollment = await this.requireOpenEnrollment(user.id, courseId);
    await this.requireLessonInCourse(lessonId, courseId);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.lessonProgress.findUnique({
        where: {
          enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId },
        },
      });

      if (existing?.isCompleted) {
        await tx.lessonProgress.update({
          where: { id: existing.id },
          data: { isCompleted: false, completedAt: null, lastAccessedAt: now },
        });
        await tx.enrollment.updateMany({
          where: { id: enrollment.id, status: EnrollmentStatus.COMPLETED },
          data: { status: EnrollmentStatus.ACTIVE, completedAt: null },
        });
      }
    });

    return this.buildProgress(
      await this.requireOpenEnrollment(user.id, courseId),
    );
  }

  private async buildProgress(enrollment: OpenEnrollment): Promise<CourseProgressDto> {
    const course = await this.prisma.course.findUnique({
      where: { id: enrollment.courseId },
      select: { id: true, title: true, slug: true, thumbnailUrl: true },
    });
    if (!course) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course not found',
      });
    }

    const lessons = await this.prisma.courseLesson.findMany({
      where: { section: { courseId: enrollment.courseId } },
      orderBy: [{ section: { position: 'asc' } }, { position: 'asc' }],
      select: {
        id: true,
        sectionId: true,
        title: true,
        position: true,
        section: { select: { title: true, position: true } },
      },
    });

    const progressRows = await this.prisma.lessonProgress.findMany({
      where: { enrollmentId: enrollment.id },
    });
    const byLesson = new Map(progressRows.map((row) => [row.lessonId, row]));
    const lessonsCompleted = lessons.filter((lesson) => byLesson.get(lesson.id)?.isCompleted).length;

    return {
      enrollmentId: enrollment.id,
      courseId: enrollment.courseId,
      course,
      status: enrollment.status,
      enrolledAt: enrollment.enrolledAt.toISOString(),
      completedAt: enrollment.completedAt?.toISOString() ?? null,
      lessonsTotal: lessons.length,
      lessonsCompleted,
      percentComplete: percent(lessonsCompleted, lessons.length),
      lessons: lessons.map((lesson) => {
        const progress = byLesson.get(lesson.id);
        return {
          lessonId: lesson.id,
          sectionId: lesson.sectionId,
          sectionTitle: lesson.section.title,
          title: lesson.title,
          position: lesson.position,
          sectionPosition: lesson.section.position,
          isCompleted: Boolean(progress?.isCompleted),
          completedAt: progress?.completedAt?.toISOString() ?? null,
          lastAccessedAt: progress?.lastAccessedAt?.toISOString() ?? null,
        };
      }),
    };
  }

  private async syncCourseCompletion(
    tx: Prisma.TransactionClient,
    enrollmentId: string,
    courseId: string,
    now: Date,
  ): Promise<void> {
    const total = await tx.courseLesson.count({
      where: { section: { courseId } },
    });
    if (total === 0) {
      return;
    }
    const done = await tx.lessonProgress.count({
      where: {
        enrollmentId,
        isCompleted: true,
        lesson: { section: { courseId } },
      },
    });
    if (done >= total) {
      await tx.enrollment.updateMany({
        where: { id: enrollmentId, status: EnrollmentStatus.ACTIVE },
        data: { status: EnrollmentStatus.COMPLETED, completedAt: now },
      });
    }
  }

  private async requireOpenEnrollment(studentId: string, courseId: string): Promise<OpenEnrollment> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    });
    if (
      !enrollment ||
      enrollment.status === EnrollmentStatus.CANCELLED
    ) {
      throw new NotFoundException({
        code: 'NOT_ENROLLED',
        message: 'You are not enrolled in this course',
      });
    }
    return enrollment;
  }

  private async requireLessonInCourse(lessonId: string, courseId: string): Promise<void> {
    const lesson = await this.prisma.courseLesson.findFirst({
      where: { id: lessonId, section: { courseId } },
      select: { id: true },
    });
    if (!lesson) {
      throw new NotFoundException({
        code: 'LESSON_NOT_IN_COURSE',
        message: 'Lesson does not belong to this course',
      });
    }
  }

  private async lessonTotals(courseIds: string[]): Promise<Map<string, number>> {
    const totals = new Map<string, number>();
    if (courseIds.length === 0) {
      return totals;
    }
    const sections = await this.prisma.courseSection.findMany({
      where: { courseId: { in: courseIds } },
      select: { courseId: true, _count: { select: { lessons: true } } },
    });
    for (const section of sections) {
      totals.set(section.courseId, (totals.get(section.courseId) ?? 0) + section._count.lessons);
    }
    return totals;
  }

  private async completedCounts(enrollmentIds: string[]): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (enrollmentIds.length === 0) {
      return counts;
    }
    const grouped = await this.prisma.lessonProgress.groupBy({
      by: ['enrollmentId'],
      where: { enrollmentId: { in: enrollmentIds }, isCompleted: true },
      _count: { _all: true },
    });
    for (const row of grouped) {
      counts.set(row.enrollmentId, row._count._all);
    }
    return counts;
  }
}

function percent(done: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.round((done / total) * 100);
}
