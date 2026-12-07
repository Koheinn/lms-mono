import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole, type Prisma, type User } from '@prisma/client';
import type { PaginatedResult } from '../../common/dto/pagination-query.dto';
import { paginateMeta, paginationArgs } from '../../common/dto/pagination-query.dto';
import {
  isForeignKeyViolation,
  isUniqueViolation,
  uniqueTargets,
} from '../../common/utils/prisma-error.util';
import { uniqueSlug } from '../../common/utils/slug.util';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  toCategoryDto,
  type CategoryDeleteResultDto,
  type CategoryDto,
} from './dto/category.dto';
import type { CreateCategoryDto } from './dto/create-category.dto';
import type {
  ListAdminCategoriesQueryDto,
  ListCategoriesQueryDto,
} from './dto/list-categories.query.dto';
import type { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listPublic(
    query: ListCategoriesQueryDto,
  ): Promise<PaginatedResult<CategoryDto>> {
    return this.list(query, { activeOnly: true });
  }

  async listAdmin(
    query: ListAdminCategoriesQueryDto,
  ): Promise<PaginatedResult<CategoryDto>> {
    return this.list(query, {
      activeOnly: false,
      isActive: query.isActive,
    });
  }

  async create(actor: User, dto: CreateCategoryDto): Promise<CategoryDto> {
    this.assertAdmin(actor);
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException({
        code: 'INVALID_CATEGORY',
        message: 'Category name is required',
      });
    }

    await this.assertNameAvailable(name);
    const slug = await uniqueSlug(dto.slug?.trim() || name, (candidate) =>
      this.slugExists(candidate),
    );

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.courseCategory.create({
          data: {
            name,
            slug,
            description: this.nullableText(dto.description),
            imageUrl: this.nullableText(dto.imageUrl),
            isActive: true,
          },
        });
        await this.audit.recordInTx(tx, {
          actorId: actor.id,
          action: 'category.create',
          entityType: 'CourseCategory',
          entityId: row.id,
          metadata: { name: row.name, slug: row.slug },
        });
        return row;
      });
      return toCategoryDto(created);
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async update(
    actor: User,
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryDto> {
    this.assertAdmin(actor);
    const existing = await this.requireCategory(id);
    const data: Prisma.CourseCategoryUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException({
          code: 'INVALID_CATEGORY',
          message: 'Category name is required',
        });
      }
      if (name.toLowerCase() !== existing.name.toLowerCase()) {
        await this.assertNameAvailable(name, id);
      }
      data.name = name;
    }

    if (dto.slug !== undefined) {
      data.slug = await uniqueSlug(dto.slug, (candidate) =>
        this.slugExists(candidate, id),
      );
    }

    if (dto.description !== undefined) {
      data.description = this.nullableText(dto.description);
    }

    if (dto.imageUrl !== undefined) {
      data.imageUrl = this.nullableText(dto.imageUrl);
    }

    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException({
        code: 'NO_UPDATABLE_FIELDS',
        message: 'No updatable category fields were provided',
      });
    }

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const row = await tx.courseCategory.update({
          where: { id },
          data,
        });
        await this.audit.recordInTx(tx, {
          actorId: actor.id,
          action: 'category.update',
          entityType: 'CourseCategory',
          entityId: id,
          metadata: { fields: Object.keys(data) },
        });
        return row;
      });
      return toCategoryDto(updated);
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async remove(actor: User, id: string): Promise<CategoryDeleteResultDto> {
    this.assertAdmin(actor);
    const existing = await this.requireCategory(id);
    const courseCount = await this.prisma.course.count({
      where: { categoryId: id },
    });

    if (courseCount === 0) {
      try {
        await this.prisma.$transaction(async (tx) => {
          await tx.courseCategory.delete({ where: { id } });
          await this.audit.recordInTx(tx, {
            actorId: actor.id,
            action: 'category.delete',
            entityType: 'CourseCategory',
            entityId: id,
            metadata: { name: existing.name, slug: existing.slug },
          });
        });
        return { id, outcome: 'deleted', category: null };
      } catch (error) {
        if (!isForeignKeyViolation(error)) {
          throw error;
        }
      }
    }

    if (!existing.isActive) {
      return {
        id,
        outcome: 'deactivated',
        category: toCategoryDto(existing),
      };
    }

    const deactivated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.courseCategory.update({
        where: { id },
        data: { isActive: false },
      });
      await this.audit.recordInTx(tx, {
        actorId: actor.id,
        action: 'category.deactivate',
        entityType: 'CourseCategory',
        entityId: id,
        metadata: { courseCount },
      });
      return row;
    });

    return {
      id,
      outcome: 'deactivated',
      category: toCategoryDto(deactivated),
    };
  }

  private async list(
    query: ListCategoriesQueryDto,
    options: { activeOnly: boolean; isActive?: boolean },
  ): Promise<PaginatedResult<CategoryDto>> {
    const { skip, take, page, pageSize } = paginationArgs(query.page, query.pageSize);
    const q = query.q?.trim();
    const sort = query.sort === 'createdAt' ? 'createdAt' : 'name';
    const order = query.order === 'desc' ? 'desc' : 'asc';
    const orderBy: Prisma.CourseCategoryOrderByWithRelationInput =
      sort === 'createdAt' ? { createdAt: order } : { name: order };

    const where: Prisma.CourseCategoryWhereInput = {};
    if (options.activeOnly) {
      where.isActive = true;
    } else if (options.isActive !== undefined) {
      where.isActive = options.isActive;
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [totalItems, rows] = await this.prisma.$transaction([
      this.prisma.courseCategory.count({ where }),
      this.prisma.courseCategory.findMany({
        where,
        orderBy,
        skip,
        take,
      }),
    ]);

    return {
      data: rows.map(toCategoryDto),
      meta: paginateMeta(totalItems, page, pageSize),
    };
  }

  private async requireCategory(id: string) {
    const category = await this.prisma.courseCategory.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'Category not found',
      });
    }
    return category;
  }

  private async assertNameAvailable(name: string, excludeId?: string): Promise<void> {
    const existing = await this.prisma.courseCategory.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException({
        code: 'CATEGORY_NAME_TAKEN',
        message: 'A category with this name already exists',
      });
    }
  }

  private async slugExists(candidate: string, excludeId?: string): Promise<boolean> {
    const existing = await this.prisma.courseCategory.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) {
      return false;
    }
    return existing.id !== excludeId;
  }

  private nullableText(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private assertAdmin(actor: User): void {
    if (actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to access this resource',
      });
    }
  }

  private rethrowUnique(error: unknown): never {
    if (isUniqueViolation(error)) {
      const targets = uniqueTargets(error);
      if (targets.some((target) => target.includes('slug'))) {
        throw new ConflictException({
          code: 'CATEGORY_SLUG_TAKEN',
          message: 'A category with this slug already exists',
        });
      }
      throw new ConflictException({
        code: 'CATEGORY_NAME_TAKEN',
        message: 'A category with this name already exists',
      });
    }
    throw error;
  }
}
