import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  InstructorApplication,
  InstructorApplicationStatus,
  User,
  UserRole,
} from '@prisma/client';

export class ApplicantSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ enum: ['ADMIN', 'INSTRUCTOR', 'STUDENT'] })
  role!: UserRole;
}

export class InstructorApplicationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty()
  qualifications!: string;

  @ApiProperty()
  experience!: string;

  @ApiProperty()
  motivation!: string;

  @ApiProperty()
  specialty!: string;

  @ApiProperty()
  yearsExperience!: number;

  @ApiPropertyOptional({ nullable: true, type: String })
  portfolioUrl!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  linkedInUrl!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  phone!: string | null;

  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'REJECTED'] })
  status!: InstructorApplicationStatus;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  reviewedById!: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  reviewedAt!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  reviewNotes!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiPropertyOptional({ type: ApplicantSummaryDto })
  applicant?: ApplicantSummaryDto;
}

export function toInstructorApplicationDto(
  application: InstructorApplication & {
    applicant?: Pick<User, 'id' | 'name' | 'email' | 'role'>;
  },
  options?: { includeApplicant?: boolean },
): InstructorApplicationDto {
  const dto: InstructorApplicationDto = {
    id: application.id,
    userId: application.userId,
    qualifications: application.qualifications,
    experience: application.experience,
    motivation: application.motivation,
    specialty: application.specialty ?? '',
    yearsExperience: application.yearsExperience ?? 0,
    portfolioUrl: application.portfolioUrl ?? null,
    linkedInUrl: application.linkedInUrl ?? null,
    phone: application.phone ?? null,
    status: application.status,
    reviewedById: application.reviewedById,
    reviewedAt: application.reviewedAt?.toISOString() ?? null,
    reviewNotes: application.reviewNotes,
    createdAt: application.createdAt.toISOString(),
    updatedAt: application.updatedAt.toISOString(),
  };

  if (options?.includeApplicant && application.applicant) {
    dto.applicant = {
      id: application.applicant.id,
      name: application.applicant.name,
      email: application.applicant.email,
      role: application.applicant.role,
    };
  }

  return dto;
}
