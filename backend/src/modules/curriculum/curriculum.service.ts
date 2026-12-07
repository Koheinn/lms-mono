import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  LessonContentType,
  UserRole,
  type CourseLesson,
  type CourseSection,
  type Prisma,
  type User,
} from '@prisma/client';
import { isPublicSlug } from '../../common/utils/slug.util';
import { isUniqueViolation } from '../../common/utils/prisma-error.util';
import { CoursesService } from '../courses/courses.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateLessonDto, UpdateLessonDto } from './dto/section-lesson.dto';
import type { CurriculumDto, LessonViewDto, SectionViewDto } from './dto/curriculum.dto';
import { canViewCourseCurriculum, canViewLessonContent } from './lesson-access';

type CourseWithCurriculum = Prisma.CourseGetPayload<{
  include: {
    sections: {
      include: { lessons: true };
    };
  };
}>;

@Injectable()
export class CurriculumService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly coursesService: CoursesService,
  ) {}

  async getCurriculum(slug: string, viewer: User | null): Promise<CurriculumDto> {
    const course = await this.loadCourse(slug);
    const access = await this.resolveAccess(course, viewer);
    if (!canViewCourseCurriculum({ status: course.status, ...access })) {
      throw this.courseNotFound();
    }
    return this.toCurriculum(course, access);
  }

  async getLesson(
    slug: string,
    lessonId: string,
    viewer: User | null,
  ): Promise<LessonViewDto> {
    const course = await this.loadCourse(slug);
    const access = await this.resolveAccess(course, viewer);
    if (!canViewCourseCurriculum({ status: course.status, ...access })) {
      throw this.courseNotFound();
    }
    const lesson = course.sections
      .flatMap((section) => section.lessons)
      .find((item) => item.id === lessonId);
    if (!lesson) {
      throw new NotFoundException({
        code: 'LESSON_NOT_FOUND',
        message: 'Lesson not found',
      });
    }
    return this.toLesson(lesson, course.status, access);
  }

  async createSection(user: User, courseId: string, title: string, description?: string) {
    await this.coursesService.getOwnedEditableCourse(courseId, user.id);
    const name = title.trim();
    if (!name) {
      throw new BadRequestException({
        code: 'INVALID_SECTION',
        message: 'Section title is required',
      });
    }

    const last = await this.prisma.courseSection.findFirst({
      where: { courseId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    try {
      return await this.prisma.courseSection.create({
        data: {
          courseId,
          title: name,
          description: this.nullableText(description),
          position: (last?.position ?? 0) + 1,
        },
      });
    } catch (error) {
      this.rethrowPositionConflict(error);
    }
  }

  async updateSection(
    user: User,
    courseId: string,
    sectionId: string,
    input: { title?: string; description?: string },
  ): Promise<CourseSection> {
    await this.coursesService.getOwnedEditableCourse(courseId, user.id);
    const section = await this.requireSection(courseId, sectionId);
    const data: Prisma.CourseSectionUpdateInput = {};
    if (input.title !== undefined) {
      const title = input.title.trim();
      if (!title) {
        throw new BadRequestException({
          code: 'INVALID_SECTION',
          message: 'Section title is required',
        });
      }
      data.title = title;
    }
    if (input.description !== undefined) {
      data.description = this.nullableText(input.description);
    }
    if (Object.keys(data).length === 0) {
      throw new BadRequestException({
        code: 'NO_UPDATABLE_FIELDS',
        message: 'No updatable section fields were provided',
      });
    }
    return this.prisma.courseSection.update({
      where: { id: section.id },
      data,
    });
  }

  async deleteSection(
    user: User,
    courseId: string,
    sectionId: string,
  ): Promise<{ id: string; deleted: true }> {
    await this.coursesService.getOwnedEditableCourse(courseId, user.id);
    await this.requireSection(courseId, sectionId);

    await this.prisma.$transaction(async (tx) => {
      await tx.courseSection.delete({ where: { id: sectionId } });
      const remaining = await tx.courseSection.findMany({
        where: { courseId },
        orderBy: { position: 'asc' },
        select: { id: true },
      });
      await this.rewriteSectionPositions(tx, remaining.map((row) => row.id));
    });

    return { id: sectionId, deleted: true };
  }

  async reorderSections(
    user: User,
    courseId: string,
    orderedIds: string[],
  ): Promise<{ courseId: string; orderedIds: string[] }> {
    await this.coursesService.getOwnedEditableCourse(courseId, user.id);
    const sections = await this.prisma.courseSection.findMany({
      where: { courseId },
      select: { id: true },
    });
    this.assertSameSet(
      sections.map((section) => section.id),
      orderedIds,
    );

    await this.prisma.$transaction(async (tx) => {
      await this.rewriteSectionPositions(tx, orderedIds);
    });

    return { courseId, orderedIds };
  }

  async createLesson(
    user: User,
    courseId: string,
    sectionId: string,
    dto: CreateLessonDto,
  ): Promise<CourseLesson> {
    await this.coursesService.getOwnedEditableCourse(courseId, user.id);
    await this.requireSection(courseId, sectionId);
    const title = dto.title.trim();
    if (!title) {
      throw new BadRequestException({
        code: 'INVALID_LESSON',
        message: 'Lesson title is required',
      });
    }
    const contentUrl = this.nullableText(dto.contentUrl);
    const contentBody = this.nullableText(dto.contentBody);
    this.assertLessonContent(dto.contentType, contentUrl, contentBody);

    const last = await this.prisma.courseLesson.findFirst({
      where: { sectionId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    try {
      return await this.prisma.courseLesson.create({
        data: {
          sectionId,
          title,
          description: this.nullableText(dto.description),
          contentType: dto.contentType,
          contentUrl,
          contentBody,
          durationSeconds: dto.durationSeconds,
          isPreview: dto.isPreview ?? false,
          position: (last?.position ?? 0) + 1,
        },
      });
    } catch (error) {
      this.rethrowPositionConflict(error);
    }
  }

  async updateLesson(
    user: User,
    courseId: string,
    lessonId: string,
    dto: UpdateLessonDto,
  ): Promise<CourseLesson> {
    await this.coursesService.getOwnedEditableCourse(courseId, user.id);
    const lesson = await this.requireLesson(courseId, lessonId);
    const contentType = dto.contentType ?? lesson.contentType;
    const contentUrl =
      dto.contentUrl !== undefined ? this.nullableText(dto.contentUrl) : lesson.contentUrl;
    const contentBody =
      dto.contentBody !== undefined ? this.nullableText(dto.contentBody) : lesson.contentBody;

    const data: Prisma.CourseLessonUpdateInput = {};
    if (dto.title !== undefined) {
      const title = dto.title.trim();
      if (!title) {
        throw new BadRequestException({
          code: 'INVALID_LESSON',
          message: 'Lesson title is required',
        });
      }
      data.title = title;
    }
    if (dto.description !== undefined) {
      data.description = this.nullableText(dto.description);
    }
    if (dto.contentType !== undefined) {
      data.contentType = dto.contentType;
    }
    if (dto.contentUrl !== undefined) {
      data.contentUrl = contentUrl;
    }
    if (dto.contentBody !== undefined) {
      data.contentBody = contentBody;
    }
    if (dto.durationSeconds !== undefined) {
      data.durationSeconds = dto.durationSeconds;
    }
    if (dto.isPreview !== undefined) {
      data.isPreview = dto.isPreview;
    }
    if (Object.keys(data).length === 0) {
      throw new BadRequestException({
        code: 'NO_UPDATABLE_FIELDS',
        message: 'No updatable lesson fields were provided',
      });
    }

    if (
      dto.contentType !== undefined ||
      dto.contentUrl !== undefined ||
      dto.contentBody !== undefined
    ) {
      this.assertLessonContent(contentType, contentUrl, contentBody);
    }

    return this.prisma.courseLesson.update({
      where: { id: lesson.id },
      data,
    });
  }

  async deleteLesson(
    user: User,
    courseId: string,
    lessonId: string,
  ): Promise<{ id: string; deleted: true }> {
    await this.coursesService.getOwnedEditableCourse(courseId, user.id);
    const lesson = await this.requireLesson(courseId, lessonId);

    await this.prisma.$transaction(async (tx) => {
      await tx.courseLesson.delete({ where: { id: lesson.id } });
      const remaining = await tx.courseLesson.findMany({
        where: { sectionId: lesson.sectionId },
        orderBy: { position: 'asc' },
        select: { id: true },
      });
      await this.rewriteLessonPositions(
        tx,
        remaining.map((row) => row.id),
      );
    });

    return { id: lessonId, deleted: true };
  }

  async reorderLessons(
    user: User,
    courseId: string,
    sectionId: string,
    orderedIds: string[],
  ): Promise<{ sectionId: string; orderedIds: string[] }> {
    await this.coursesService.getOwnedEditableCourse(courseId, user.id);
    await this.requireSection(courseId, sectionId);
    const lessons = await this.prisma.courseLesson.findMany({
      where: { sectionId },
      select: { id: true },
    });
    this.assertSameSet(
      lessons.map((lesson) => lesson.id),
      orderedIds,
    );

    await this.prisma.$transaction(async (tx) => {
      await this.rewriteLessonPositions(tx, orderedIds);
    });

    return { sectionId, orderedIds };
  }

  private async loadCourse(slug: string): Promise<CourseWithCurriculum> {
    if (!isPublicSlug(slug)) {
      throw this.courseNotFound();
    }
    const course = await this.prisma.course.findUnique({
      where: { slug },
      include: {
        sections: {
          orderBy: { position: 'asc' },
          include: { lessons: { orderBy: { position: 'asc' } } },
        },
      },
    });
    if (!course) {
      throw this.courseNotFound();
    }
    return course;
  }

  private async resolveAccess(course: { id: string; instructorId: string }, viewer: User | null) {
    const isOwner = viewer?.id === course.instructorId;
    const isAdmin = viewer?.role === UserRole.ADMIN;
    let isEnrolled = false;
    if (viewer && !isOwner && !isAdmin) {
      const enrollment = await this.prisma.enrollment.findUnique({
        where: {
          studentId_courseId: { studentId: viewer.id, courseId: course.id },
        },
        select: { status: true },
      });
      isEnrolled =
        enrollment?.status === EnrollmentStatus.ACTIVE ||
        enrollment?.status === EnrollmentStatus.COMPLETED;
    } else if (viewer && (isOwner || isAdmin)) {
      isEnrolled = false;
    }
    return { isOwner, isAdmin, isEnrolled };
  }

  private toCurriculum(
    course: CourseWithCurriculum,
    access: { isOwner: boolean; isAdmin: boolean; isEnrolled: boolean },
  ): CurriculumDto {
    const sections: SectionViewDto[] = course.sections.map((section) => ({
      id: section.id,
      title: section.title,
      description: section.description,
      position: section.position,
      lessons: section.lessons.map((lesson) => this.toLesson(lesson, course.status, access)),
    }));
    return {
      course: {
        id: course.id,
        title: course.title,
        slug: course.slug,
        status: course.status,
      },
      sections,
    };
  }

  private toLesson(
    lesson: CourseLesson,
    courseStatus: CourseWithCurriculum['status'],
    access: { isOwner: boolean; isAdmin: boolean; isEnrolled: boolean },
  ): LessonViewDto {
    const allowed = canViewLessonContent({
      isPreview: lesson.isPreview,
      courseStatus,
      ...access,
    });
    return {
      id: lesson.id,
      sectionId: lesson.sectionId,
      title: lesson.title,
      description: lesson.description,
      contentType: lesson.contentType,
      durationSeconds: lesson.durationSeconds,
      position: lesson.position,
      isPreview: lesson.isPreview,
      locked: !allowed,
      contentUrl: allowed ? lesson.contentUrl : null,
      contentBody: allowed ? lesson.contentBody : null,
    };
  }

  private async requireSection(courseId: string, sectionId: string): Promise<CourseSection> {
    const section = await this.prisma.courseSection.findUnique({ where: { id: sectionId } });
    if (!section || section.courseId !== courseId) {
      throw new NotFoundException({
        code: 'SECTION_NOT_FOUND',
        message: 'Section not found',
      });
    }
    return section;
  }

  private async requireLesson(courseId: string, lessonId: string) {
    const lesson = await this.prisma.courseLesson.findUnique({
      where: { id: lessonId },
      include: { section: { select: { courseId: true } } },
    });
    if (!lesson || lesson.section.courseId !== courseId) {
      throw new NotFoundException({
        code: 'LESSON_NOT_FOUND',
        message: 'Lesson not found',
      });
    }
    return lesson;
  }

  private assertLessonContent(
    contentType: LessonContentType,
    contentUrl: string | null,
    contentBody: string | null,
  ): void {
    if (contentType === LessonContentType.ARTICLE) {
      if (!contentBody) {
        throw new BadRequestException({
          code: 'LESSON_CONTENT_REQUIRED',
          message: 'Article lessons require a body',
        });
      }
      return;
    }
    if (!contentUrl) {
      throw new BadRequestException({
        code: 'LESSON_CONTENT_REQUIRED',
        message: 'Video and resource lessons require a content URL',
      });
    }
  }

  private assertSameSet(existingIds: string[], orderedIds: string[]): void {
    if (existingIds.length !== orderedIds.length) {
      throw new BadRequestException({
        code: 'INVALID_REORDER',
        message: 'Reorder must include every item exactly once',
      });
    }
    const existing = new Set(existingIds);
    const seen = new Set<string>();
    for (const id of orderedIds) {
      if (!existing.has(id) || seen.has(id)) {
        throw new BadRequestException({
          code: 'INVALID_REORDER',
          message: 'Reorder must include every item exactly once',
        });
      }
      seen.add(id);
    }
  }

  private async rewriteSectionPositions(
    tx: Prisma.TransactionClient,
    orderedIds: string[],
  ): Promise<void> {
    for (let index = 0; index < orderedIds.length; index += 1) {
      await tx.courseSection.update({
        where: { id: orderedIds[index] },
        data: { position: -(index + 1) },
      });
    }
    for (let index = 0; index < orderedIds.length; index += 1) {
      await tx.courseSection.update({
        where: { id: orderedIds[index] },
        data: { position: index + 1 },
      });
    }
  }

  private async rewriteLessonPositions(
    tx: Prisma.TransactionClient,
    orderedIds: string[],
  ): Promise<void> {
    for (let index = 0; index < orderedIds.length; index += 1) {
      await tx.courseLesson.update({
        where: { id: orderedIds[index] },
        data: { position: -(index + 1) },
      });
    }
    for (let index = 0; index < orderedIds.length; index += 1) {
      await tx.courseLesson.update({
        where: { id: orderedIds[index] },
        data: { position: index + 1 },
      });
    }
  }

  private nullableText(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private courseNotFound(): NotFoundException {
    return new NotFoundException({
      code: 'COURSE_NOT_FOUND',
      message: 'Course not found',
    });
  }

  private rethrowPositionConflict(error: unknown): never {
    if (isUniqueViolation(error)) {
      throw new ConflictException({
        code: 'POSITION_CONFLICT',
        message: 'Could not assign a unique position. Retry the request.',
      });
    }
    throw error;
  }
}
