import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CourseStatus,
  UserRole,
  type Course,
  type Prisma,
  type User,
} from '@prisma/client';
import type { PaginatedResult } from '../../common/dto/pagination-query.dto';
import { paginateMeta, paginationArgs } from '../../common/dto/pagination-query.dto';
import { isUniqueViolation } from '../../common/utils/prisma-error.util';
import { uniqueSlug } from '../../common/utils/slug.util';
import type { AppConfig } from '../../config/configuration';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { toCourseDto, type CourseDto, type CourseMapperInput } from './dto/course.dto';
import type { CreateCourseDto } from './dto/create-course.dto';
import type {
  ListAdminCoursesQueryDto,
  ListInstructorCoursesQueryDto,
  ListPublishedCoursesQueryDto,
} from './dto/list-courses.query.dto';
import type { RejectCourseDto } from './dto/reject-course.dto';
import type { UpdateCourseDto } from './dto/update-course.dto';

const EDITABLE_STATUSES: CourseStatus[] = [CourseStatus.DRAFT, CourseStatus.REJECTED];

function courseInclude() {
  return {
    category: { select: { id: true, name: true, slug: true, isActive: true } },
    instructor: { select: { id: true, name: true } },
    sections: { select: { _count: { select: { lessons: true } } } },
    _count: { select: { sections: true, enrollments: true } },
  } satisfies Prisma.CourseInclude;
}

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async listPublished(
    query: ListPublishedCoursesQueryDto,
  ): Promise<PaginatedResult<CourseDto>> {
    const where: Prisma.CourseWhereInput = {
      status: CourseStatus.PUBLISHED,
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...this.searchWhere(query.q),
    };
    const sort = query.sort === 'title' || query.sort === 'createdAt' ? query.sort : 'publishedAt';
    return this.listWhere(where, query, sort);
  }

  async getPublishedBySlug(slug: string): Promise<CourseDto> {
    const course = await this.findBySlug(slug);
    if (!course || course.status !== CourseStatus.PUBLISHED) {
      throw this.courseNotFound();
    }
    return this.present(course, 'public');
  }

  async listForInstructor(
    user: User,
    query: ListInstructorCoursesQueryDto,
  ): Promise<PaginatedResult<CourseDto>> {
    this.assertInstructor(user);
    const where: Prisma.CourseWhereInput = {
      instructorId: user.id,
      ...(query.status ? { status: query.status } : {}),
      ...this.searchWhere(query.q),
    };
    const sort = query.sort === 'title' || query.sort === 'createdAt' ? query.sort : 'updatedAt';
    return this.listWhere(where, query, sort, 'manage');
  }

  async getForInstructor(user: User, courseId: string): Promise<CourseDto> {
    this.assertInstructor(user);
    const course = await this.findById(courseId);
    if (!course) {
      throw this.courseNotFound();
    }
    if (course.instructorId !== user.id) {
      throw this.notOwner();
    }
    return this.present(course, 'manage');
  }

  async create(user: User, dto: CreateCourseDto): Promise<CourseDto> {
    this.assertInstructor(user);
    await this.requireActiveCategory(dto.categoryId);
    const title = dto.title.trim();
    const shortDescription = dto.shortDescription.trim();
    const description = dto.description.trim();
    this.assertText(title, shortDescription, description);
    const slug = await this.makeSlug(title);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.course.create({
          data: {
            instructorId: user.id,
            categoryId: dto.categoryId,
            title,
            slug,
            shortDescription,
            description,
            thumbnailUrl: this.nullableText(dto.thumbnailUrl),
            price: dto.price ?? 0,
            kpayAccountHint: this.nullableText(dto.kpayAccountHint),
            difficulty: dto.difficulty,
            language: dto.language?.trim() || 'en',
            status: CourseStatus.DRAFT,
          },
          include: courseInclude(),
        });
        await this.audit.recordInTx(tx, {
          actorId: user.id,
          action: 'course.create',
          entityType: 'Course',
          entityId: row.id,
          metadata: { slug: row.slug, categoryId: row.categoryId },
        });
        return row;
      });
      return this.present(created, 'manage');
    } catch (error) {
      this.rethrowSlugConflict(error);
    }
  }

  async update(user: User, courseId: string, dto: UpdateCourseDto): Promise<CourseDto> {
    this.assertInstructor(user);
    const existing = await this.getOwnedEditableCourse(courseId, user.id);
    const data: Prisma.CourseUncheckedUpdateManyInput = {};

    if (dto.title !== undefined) {
      const title = dto.title.trim();
      if (!title) {
        throw new BadRequestException({
          code: 'INVALID_COURSE',
          message: 'Title is required',
        });
      }
      data.title = title;
      if (title !== existing.title) {
        data.slug = await this.makeSlug(title, existing.id);
      }
    }
    if (dto.shortDescription !== undefined) {
      const shortDescription = dto.shortDescription.trim();
      if (!shortDescription) {
        throw new BadRequestException({
          code: 'INVALID_COURSE',
          message: 'Short description is required',
        });
      }
      data.shortDescription = shortDescription;
    }
    if (dto.description !== undefined) {
      const description = dto.description.trim();
      if (!description) {
        throw new BadRequestException({
          code: 'INVALID_COURSE',
          message: 'Description is required',
        });
      }
      data.description = description;
    }
    if (dto.categoryId !== undefined) {
      await this.requireActiveCategory(dto.categoryId);
      data.categoryId = dto.categoryId;
    }
    if (dto.thumbnailUrl !== undefined) {
      data.thumbnailUrl = this.nullableText(dto.thumbnailUrl);
    }
    if (dto.difficulty !== undefined) {
      data.difficulty = dto.difficulty;
    }
    if (dto.language !== undefined) {
      const language = dto.language.trim();
      if (!language) {
        throw new BadRequestException({
          code: 'INVALID_COURSE',
          message: 'Language is required',
        });
      }
      data.language = language;
    }
    if (dto.price !== undefined) {
      data.price = dto.price;
    }
    if (dto.kpayAccountHint !== undefined) {
      data.kpayAccountHint = this.nullableText(dto.kpayAccountHint);
    }

    const changed = Object.keys(data);
    if (changed.length === 0) {
      throw new BadRequestException({
        code: 'NO_UPDATABLE_FIELDS',
        message: 'No updatable course fields were provided',
      });
    }

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.course.updateMany({
          where: {
            id: existing.id,
            instructorId: user.id,
            status: { in: EDITABLE_STATUSES },
          },
          data,
        });
        if (claimed.count !== 1) {
          throw new ConflictException({
            code: 'COURSE_NOT_EDITABLE',
            message: 'Only draft or rejected courses can be edited',
          });
        }
        await this.audit.recordInTx(tx, {
          actorId: user.id,
          action: 'course.update',
          entityType: 'Course',
          entityId: existing.id,
          metadata: { fields: changed },
        });
        return tx.course.findUniqueOrThrow({
          where: { id: existing.id },
          include: courseInclude(),
        });
      });
        return this.present(updated, 'manage');
    } catch (error) {
      this.rethrowSlugConflict(error);
    }
  }

  async submit(user: User, courseId: string): Promise<CourseDto> {
    const existing = await this.requireOwned(user, courseId);
    await this.requireActiveCategory(existing.categoryId);
    return this.transitionOwned({
      user,
      course: existing,
      from: EDITABLE_STATUSES,
      to: CourseStatus.PENDING_REVIEW,
      action: 'course.submit',
      data: {
        rejectionReason: null,
        reviewedById: null,
        reviewedAt: null,
      },
    });
  }

  async withdraw(user: User, courseId: string): Promise<CourseDto> {
    const existing = await this.requireOwned(user, courseId);
    return this.transitionOwned({
      user,
      course: existing,
      from: [CourseStatus.PENDING_REVIEW],
      to: CourseStatus.DRAFT,
      action: 'course.withdraw',
    });
  }

  async unpublish(user: User, courseId: string): Promise<CourseDto> {
    const existing = await this.requireOwned(user, courseId);
    return this.transitionOwned({
      user,
      course: existing,
      from: [CourseStatus.PUBLISHED],
      to: CourseStatus.DRAFT,
      action: 'course.unpublish',
      data: { publishedAt: null },
    });
  }

  async archiveAsInstructor(user: User, courseId: string): Promise<CourseDto> {
    const existing = await this.requireOwned(user, courseId);
    return this.transitionOwned({
      user,
      course: existing,
      from: [
        CourseStatus.DRAFT,
        CourseStatus.REJECTED,
        CourseStatus.PENDING_REVIEW,
        CourseStatus.PUBLISHED,
      ],
      to: CourseStatus.ARCHIVED,
      action: 'course.archive',
    });
  }

  async listForAdmin(query: ListAdminCoursesQueryDto): Promise<PaginatedResult<CourseDto>> {
    const where: Prisma.CourseWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.instructorId ? { instructorId: query.instructorId } : {}),
      ...this.searchWhere(query.q),
    };
    const sort =
      query.sort === 'title' || query.sort === 'createdAt' || query.sort === 'publishedAt'
        ? query.sort
        : 'updatedAt';
    return this.listWhere(where, query, sort, 'manage');
  }

  async getForAdmin(courseId: string): Promise<CourseDto> {
    const course = await this.findById(courseId);
    if (!course) {
      throw this.courseNotFound();
    }
    return this.present(course, 'manage');
  }

  async approve(reviewer: User, courseId: string): Promise<CourseDto> {
    return this.review(reviewer, courseId, 'approve');
  }

  async reject(reviewer: User, courseId: string, dto: RejectCourseDto): Promise<CourseDto> {
    const rejectionReason = dto.rejectionReason.trim();
    if (rejectionReason.length < 10) {
      throw new BadRequestException({
        code: 'INVALID_REJECTION_REASON',
        message: 'A rejection reason of at least 10 characters is required',
      });
    }
    return this.review(reviewer, courseId, 'reject', rejectionReason);
  }

  async archiveAsAdmin(reviewer: User, courseId: string): Promise<CourseDto> {
    this.assertAdmin(reviewer);
    const existing = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!existing) {
      throw this.courseNotFound();
    }
    this.assertNotSelfReview(existing, reviewer);
    if (existing.status === CourseStatus.ARCHIVED) {
      throw new ConflictException({
        code: 'COURSE_ALREADY_ARCHIVED',
        message: 'This course is already archived',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.course.updateMany({
        where: {
          id: courseId,
          status: { not: CourseStatus.ARCHIVED },
        },
        data: { status: CourseStatus.ARCHIVED },
      });
      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'COURSE_STATE_CONFLICT',
          message: 'This course could not be archived',
        });
      }
      await this.audit.recordInTx(tx, {
        actorId: reviewer.id,
        action: 'course.archive',
        entityType: 'Course',
        entityId: courseId,
        metadata: { from: existing.status, to: CourseStatus.ARCHIVED },
      });
      return tx.course.findUniqueOrThrow({
        where: { id: courseId },
        include: courseInclude(),
      });
    });

    return this.present(updated, 'manage');
  }

  /**
   * Owner-only edit gate for curriculum changes.
   * Draft and rejected courses can change; published courses must be unpublished first.
   */
  async getOwnedEditableCourse(courseId: string, instructorId: string): Promise<Course> {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw this.courseNotFound();
    }
    if (course.instructorId !== instructorId) {
      throw this.notOwner();
    }
    if (!EDITABLE_STATUSES.includes(course.status)) {
      throw new ConflictException({
        code: 'COURSE_NOT_EDITABLE',
        message: 'Only draft or rejected courses can be edited',
      });
    }
    return course;
  }

  private async review(
    reviewer: User,
    courseId: string,
    decision: 'approve' | 'reject',
    rejectionReason?: string,
  ): Promise<CourseDto> {
    this.assertAdmin(reviewer);
    const existing = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!existing) {
      throw this.courseNotFound();
    }
    this.assertNotSelfReview(existing, reviewer);
    if (existing.status !== CourseStatus.PENDING_REVIEW) {
      throw new ConflictException({
        code: 'COURSE_NOT_PENDING',
        message: 'Only courses pending review can be approved or rejected',
      });
    }
    if (decision === 'approve') {
      await this.requireActiveCategory(existing.categoryId);
    }

    const now = new Date();
    const to = decision === 'approve' ? CourseStatus.PUBLISHED : CourseStatus.REJECTED;
    const data: Prisma.CourseUncheckedUpdateManyInput =
      decision === 'approve'
        ? {
            status: CourseStatus.PUBLISHED,
            publishedAt: now,
            reviewedById: reviewer.id,
            reviewedAt: now,
            rejectionReason: null,
          }
        : {
            status: CourseStatus.REJECTED,
            reviewedById: reviewer.id,
            reviewedAt: now,
            rejectionReason,
          };

    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.course.updateMany({
        where: { id: courseId, status: CourseStatus.PENDING_REVIEW },
        data,
      });
      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'COURSE_ALREADY_REVIEWED',
          message: 'This course has already been reviewed',
        });
      }
      await this.audit.recordInTx(tx, {
        actorId: reviewer.id,
        action: decision === 'approve' ? 'course.approve' : 'course.reject',
        entityType: 'Course',
        entityId: courseId,
        metadata: { from: existing.status, to },
      });
      return tx.course.findUniqueOrThrow({
        where: { id: courseId },
        include: courseInclude(),
      });
    });

    return this.present(updated, 'manage');
  }

  private async transitionOwned(input: {
    user: User;
    course: Course;
    from: CourseStatus[];
    to: CourseStatus;
    action: string;
    data?: Prisma.CourseUncheckedUpdateManyInput;
  }): Promise<CourseDto> {
    if (!input.from.includes(input.course.status)) {
      throw new ConflictException({
        code: 'COURSE_STATE_CONFLICT',
        message: `This course cannot move from ${input.course.status} to ${input.to}`,
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.course.updateMany({
        where: {
          id: input.course.id,
          instructorId: input.user.id,
          status: { in: input.from },
        },
        data: {
          status: input.to,
          ...input.data,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'COURSE_STATE_CONFLICT',
          message: 'The course state changed before this update was saved',
        });
      }
      await this.audit.recordInTx(tx, {
        actorId: input.user.id,
        action: input.action,
        entityType: 'Course',
        entityId: input.course.id,
        metadata: { from: input.course.status, to: input.to },
      });
      return tx.course.findUniqueOrThrow({
        where: { id: input.course.id },
        include: courseInclude(),
      });
    });

    return this.present(updated, 'manage');
  }

  private async requireOwned(user: User, courseId: string): Promise<Course> {
    this.assertInstructor(user);
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw this.courseNotFound();
    }
    if (course.instructorId !== user.id) {
      throw this.notOwner();
    }
    return course;
  }

  private async listWhere(
    where: Prisma.CourseWhereInput,
    query: { page?: number; pageSize?: number; order?: 'asc' | 'desc' },
    sort: 'publishedAt' | 'title' | 'createdAt' | 'updatedAt',
    audience: 'public' | 'manage' = 'public',
  ): Promise<PaginatedResult<CourseDto>> {
    const { skip, take, page, pageSize } = paginationArgs(query.page, query.pageSize);
    const order = query.order === 'asc' ? 'asc' : 'desc';
    const orderBy: Prisma.CourseOrderByWithRelationInput =
      sort === 'title'
        ? { title: order }
        : sort === 'createdAt'
          ? { createdAt: order }
          : sort === 'updatedAt'
            ? { updatedAt: order }
            : { publishedAt: order };

    const [totalItems, rows] = await this.prisma.$transaction([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({
        where,
        include: courseInclude(),
        orderBy,
        skip,
        take,
      }),
    ]);

    return {
      data: rows.map((row) => this.present(row, audience)),
      meta: paginateMeta(totalItems, page, pageSize),
    };
  }

  private searchWhere(q: string | undefined): Prisma.CourseWhereInput {
    const term = q?.trim();
    if (!term) {
      return {};
    }
    return {
      OR: [
        { title: { contains: term, mode: 'insensitive' } },
        { shortDescription: { contains: term, mode: 'insensitive' } },
      ],
    };
  }

  private async findById(id: string): Promise<CourseMapperInput | null> {
    return this.prisma.course.findUnique({
      where: { id },
      include: courseInclude(),
    });
  }

  private async findBySlug(slug: string): Promise<CourseMapperInput | null> {
    return this.prisma.course.findUnique({
      where: { slug },
      include: courseInclude(),
    });
  }

  private async makeSlug(title: string, excludeId?: string): Promise<string> {
    return uniqueSlug(title, async (candidate) => {
      const existing = await this.prisma.course.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!existing) {
        return false;
      }
      return existing.id !== excludeId;
    });
  }

  private async requireActiveCategory(categoryId: string) {
    const category = await this.prisma.courseCategory.findUnique({
      where: { id: categoryId },
      select: { id: true, isActive: true },
    });
    if (!category) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'Category not found',
      });
    }
    if (!category.isActive) {
      throw new ConflictException({
        code: 'CATEGORY_INACTIVE',
        message: 'Courses can only use an active category',
      });
    }
    return category;
  }

  private assertText(title: string, shortDescription: string, description: string): void {
    if (!title || !shortDescription || !description) {
      throw new BadRequestException({
        code: 'INVALID_COURSE',
        message: 'Title, short description, and description are required',
      });
    }
  }

  private present(course: CourseMapperInput, audience: 'public' | 'manage'): CourseDto {
    return toCourseDto(course, audience, {
      kpayFallback: this.config.get<AppConfig['kpayAccountHint']>('kpayAccountHint') ?? null,
    });
  }

  private nullableText(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private assertInstructor(user: User): void {
    if (user.role !== UserRole.INSTRUCTOR) {
      throw new ForbiddenException({
        code: 'INSTRUCTOR_ROLE_REQUIRED',
        message: 'Only instructors can manage courses',
      });
    }
  }

  private assertAdmin(user: User): void {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to access this resource',
      });
    }
  }

  private assertNotSelfReview(course: Course, reviewer: User): void {
    if (course.instructorId === reviewer.id) {
      throw new ForbiddenException({
        code: 'SELF_REVIEW_FORBIDDEN',
        message: 'Administrators cannot review their own courses',
      });
    }
  }

  private courseNotFound(): NotFoundException {
    return new NotFoundException({
      code: 'COURSE_NOT_FOUND',
      message: 'Course not found',
    });
  }

  private notOwner(): ForbiddenException {
    return new ForbiddenException({
      code: 'COURSE_FORBIDDEN',
      message: 'You do not own this course',
    });
  }

  private rethrowSlugConflict(error: unknown): never {
    if (
      error instanceof ConflictException ||
      error instanceof ForbiddenException ||
      error instanceof NotFoundException ||
      error instanceof BadRequestException
    ) {
      throw error;
    }
    if (isUniqueViolation(error)) {
      throw new ConflictException({
        code: 'COURSE_SLUG_TAKEN',
        message: 'A course with this slug already exists',
      });
    }
    throw error;
  }
}
