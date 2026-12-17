import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InstructorApplicationStatus,
  UserAccountStatus,
  UserRole,
  type Prisma,
  type User,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  toInstructorApplicationDto,
  type InstructorApplicationDto,
} from './dto/instructor-application.dto';
import type { ListInstructorApplicationsQueryDto } from './dto/list-instructor-applications.query.dto';
import type { RejectInstructorApplicationDto } from './dto/reject-instructor-application.dto';
import type { SubmitInstructorApplicationDto } from './dto/submit-instructor-application.dto';

export type PaginatedApplications = {
  data: InstructorApplicationDto[];
  meta: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
};

@Injectable()
export class InstructorApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(
    user: User,
    dto: SubmitInstructorApplicationDto,
  ): Promise<InstructorApplicationDto> {
    if (user.role !== UserRole.STUDENT) {
      throw new ForbiddenException({
        code: 'STUDENT_ROLE_REQUIRED',
        message: 'Only students can submit instructor applications',
      });
    }

    if (user.status !== UserAccountStatus.ACTIVE) {
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account is not allowed to submit applications',
      });
    }

    const qualifications = dto.qualifications.trim();
    const experience = dto.experience.trim();
    const motivation = dto.motivation.trim();
    const specialty = dto.specialty?.trim() ?? '';
    if (!qualifications || !experience || !motivation || specialty.length < 3) {
      throw new BadRequestException({
        code: 'INVALID_APPLICATION',
        message: 'Qualifications, experience, motivation, and specialty are required',
      });
    }
    if (
      !Number.isInteger(dto.yearsExperience) ||
      dto.yearsExperience < 0 ||
      dto.yearsExperience > 50
    ) {
      throw new BadRequestException({
        code: 'INVALID_APPLICATION',
        message: 'Years of experience must be a whole number from 0 to 50',
      });
    }
    const phone = this.optionalPhone(dto.phone);

    const existingPending = await this.prisma.instructorApplication.findFirst({
      where: {
        userId: user.id,
        status: InstructorApplicationStatus.PENDING,
      },
    });
    if (existingPending) {
      throw new ConflictException({
        code: 'PENDING_APPLICATION_EXISTS',
        message: 'You already have a pending instructor application',
      });
    }

    const alreadyApproved = await this.prisma.instructorApplication.findFirst({
      where: {
        userId: user.id,
        status: InstructorApplicationStatus.APPROVED,
      },
    });
    if (alreadyApproved) {
      throw new ConflictException({
        code: 'ALREADY_APPROVED_INSTRUCTOR',
        message: 'An approved instructor cannot submit another application',
      });
    }

    try {
      const created = await this.prisma.instructorApplication.create({
        data: {
          userId: user.id,
          qualifications,
          experience,
          motivation,
          specialty,
          yearsExperience: dto.yearsExperience,
          portfolioUrl: this.optionalText(dto.portfolioUrl),
          linkedInUrl: this.optionalText(dto.linkedInUrl),
          phone,
          status: InstructorApplicationStatus.PENDING,
        },
      });
      return toInstructorApplicationDto(created);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'PENDING_APPLICATION_EXISTS',
          message: 'You already have a pending instructor application',
        });
      }
      throw error;
    }
  }

  async getMine(userId: string): Promise<InstructorApplicationDto | null> {
    const application = await this.prisma.instructorApplication.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return application ? toInstructorApplicationDto(application) : null;
  }

  async listForAdmin(
    query: ListInstructorApplicationsQueryDto,
  ): Promise<PaginatedApplications> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where = query.status ? { status: query.status } : {};

    const [totalItems, rows] = await this.prisma.$transaction([
      this.prisma.instructorApplication.count({ where }),
      this.prisma.instructorApplication.findMany({
        where,
        include: {
          applicant: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: rows.map((row) =>
        toInstructorApplicationDto(row, { includeApplicant: true }),
      ),
      meta: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
      },
    };
  }

  async getForAdmin(id: string): Promise<InstructorApplicationDto> {
    const application = await this.prisma.instructorApplication.findUnique({
      where: { id },
      include: {
        applicant: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });

    if (!application) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Instructor application not found',
      });
    }

    return toInstructorApplicationDto(application, { includeApplicant: true });
  }

  async approve(
    applicationId: string,
    reviewer: User,
  ): Promise<InstructorApplicationDto> {
    this.assertAdminReviewer(reviewer);

    const existing = await this.prisma.instructorApplication.findUnique({
      where: { id: applicationId },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Instructor application not found',
      });
    }
    if (existing.userId === reviewer.id) {
      throw new ForbiddenException({
        code: 'SELF_REVIEW_FORBIDDEN',
        message: 'Administrators cannot review their own applications',
      });
    }
    if (existing.status !== InstructorApplicationStatus.PENDING) {
      throw new ConflictException({
        code: 'APPLICATION_ALREADY_REVIEWED',
        message: 'This application has already been reviewed',
      });
    }

    const reviewedAt = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.instructorApplication.updateMany({
        where: {
          id: applicationId,
          status: InstructorApplicationStatus.PENDING,
        },
        data: {
          status: InstructorApplicationStatus.APPROVED,
          reviewedById: reviewer.id,
          reviewedAt,
          reviewNotes: null,
        },
      });

      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'APPLICATION_ALREADY_REVIEWED',
          message: 'This application has already been reviewed',
        });
      }

      const applicant = await tx.user.findUnique({
        where: { id: existing.userId },
        select: { headline: true, bio: true },
      });
      const profile: Prisma.UserUpdateManyMutationInput = {
        role: UserRole.INSTRUCTOR,
      };
      const headline = (existing.specialty ?? '').trim().slice(0, 160);
      const bioSnippet = (existing.experience ?? '').trim().slice(0, 280);
      if (headline && !applicant?.headline?.trim()) {
        profile.headline = headline;
      }
      if (bioSnippet && !applicant?.bio?.trim()) {
        profile.bio = bioSnippet;
      }

      const roleUpdate = await tx.user.updateMany({
        where: {
          id: existing.userId,
          role: UserRole.STUDENT,
          status: UserAccountStatus.ACTIVE,
        },
        data: profile,
      });

      if (roleUpdate.count !== 1) {
        throw new ConflictException({
          code: 'APPLICANT_ROLE_CONFLICT',
          message: 'Unable to approve this application',
        });
      }

      return tx.instructorApplication.findUniqueOrThrow({
        where: { id: applicationId },
        include: {
          applicant: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      });
    });

    return toInstructorApplicationDto(updated, { includeApplicant: true });
  }

  async reject(
    applicationId: string,
    reviewer: User,
    dto: RejectInstructorApplicationDto,
  ): Promise<InstructorApplicationDto> {
    this.assertAdminReviewer(reviewer);

    const existing = await this.prisma.instructorApplication.findUnique({
      where: { id: applicationId },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Instructor application not found',
      });
    }
    if (existing.userId === reviewer.id) {
      throw new ForbiddenException({
        code: 'SELF_REVIEW_FORBIDDEN',
        message: 'Administrators cannot review their own applications',
      });
    }
    if (existing.status !== InstructorApplicationStatus.PENDING) {
      throw new ConflictException({
        code: 'APPLICATION_ALREADY_REVIEWED',
        message: 'This application has already been reviewed',
      });
    }

    const reviewNotes = dto.reviewNotes?.trim() || null;
    const reviewedAt = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.instructorApplication.updateMany({
        where: {
          id: applicationId,
          status: InstructorApplicationStatus.PENDING,
        },
        data: {
          status: InstructorApplicationStatus.REJECTED,
          reviewedById: reviewer.id,
          reviewedAt,
          reviewNotes,
        },
      });

      if (claimed.count !== 1) {
        throw new ConflictException({
          code: 'APPLICATION_ALREADY_REVIEWED',
          message: 'This application has already been reviewed',
        });
      }

      // Role intentionally unchanged on rejection.
      return tx.instructorApplication.findUniqueOrThrow({
        where: { id: applicationId },
        include: {
          applicant: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      });
    });

    return toInstructorApplicationDto(updated, { includeApplicant: true });
  }

  private optionalText(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private optionalPhone(value: string | undefined): string | null {
    const trimmed = value?.trim() ?? '';
    if (!trimmed) return null;
    if (!/^\+?[0-9][0-9\s().-]{5,31}$/.test(trimmed)) {
      throw new BadRequestException({
        code: 'INVALID_APPLICATION',
        message: 'Phone must be 6–32 characters and contain only digits and phone punctuation',
      });
    }
    return trimmed;
  }

  private assertAdminReviewer(reviewer: User): void {
    if (reviewer.role !== UserRole.ADMIN) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to access this resource',
      });
    }
  }
}
