import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  UserAccountStatus,
  UserRole,
  type Prisma,
  type User,
} from '@prisma/client';
import type { PaginatedResult } from '../../common/dto/pagination-query.dto';
import { paginateMeta, paginationArgs } from '../../common/dto/pagination-query.dto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { toAdminUserDto, type AdminUserDto } from './dto/admin-user.dto';
import type { ListUsersQueryDto } from './dto/list-users.query.dto';

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
  passwordHash: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: ListUsersQueryDto): Promise<PaginatedResult<AdminUserDto>> {
    const { skip, take, page, pageSize } = paginationArgs(query.page, query.pageSize);
    const q = query.q?.trim();
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const sort = query.sort === 'name' || query.sort === 'email' ? query.sort : 'createdAt';
    const order = query.order === 'asc' ? 'asc' : 'desc';
    const orderBy: Prisma.UserOrderByWithRelationInput =
      sort === 'name' ? { name: order } : sort === 'email' ? { email: order } : { createdAt: order };

    const [totalItems, rows] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: userSelect,
        orderBy,
        skip,
        take,
      }),
    ]);

    return {
      data: rows.map((row) => toAdminUserDto(row)),
      meta: paginateMeta(totalItems, page, pageSize),
    };
  }

  async getOne(id: string): Promise<AdminUserDto> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...userSelect,
        oauthAccounts: {
          select: { provider: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        _count: { select: { enrollments: true, coursesTaught: true } },
      },
    });
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }
    return toAdminUserDto(user);
  }

  async suspend(actor: User, userId: string): Promise<AdminUserDto> {
    return this.setStatus(actor, userId, UserAccountStatus.SUSPENDED, 'user.suspend');
  }

  async reactivate(actor: User, userId: string): Promise<AdminUserDto> {
    return this.setStatus(actor, userId, UserAccountStatus.ACTIVE, 'user.reactivate');
  }

  private async setStatus(
    actor: User,
    userId: string,
    next: UserAccountStatus,
    action: string,
  ): Promise<AdminUserDto> {
    if (actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to access this resource',
      });
    }
    if (actor.id === userId) {
      throw new ForbiddenException({
        code: 'SELF_ACTION_FORBIDDEN',
        message: 'Administrators cannot change their own account status',
      });
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }
    if (existing.status === next) {
      throw new ConflictException({
        code: next === UserAccountStatus.SUSPENDED ? 'USER_ALREADY_SUSPENDED' : 'USER_NOT_SUSPENDED',
        message:
          next === UserAccountStatus.SUSPENDED
            ? 'User is already suspended'
            : 'User is not suspended',
      });
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.user.updateMany({
        where: { id: userId, status: existing.status },
        data: {
          status: next,
          tokenVersion: { increment: 1 },
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'USER_STATE_CONFLICT',
          message: 'The account status changed before this update was saved',
        });
      }

      await tx.refreshSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await this.audit.recordInTx(tx, {
        actorId: actor.id,
        action,
        entityType: 'User',
        entityId: userId,
        metadata: { from: existing.status, to: next },
      });

      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: userSelect,
      });
    });

    return toAdminUserDto(updated);
  }
}
