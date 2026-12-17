import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EnrollmentStatus, type Enrollment } from '@prisma/client';

export class EnrollmentStudentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional()
  email?: string;
}

export class EnrollmentCourseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  slug!: string;
}

export class EnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty({ format: 'uuid' })
  courseId!: string;

  @ApiProperty({ enum: EnrollmentStatus })
  status!: EnrollmentStatus;

  @ApiProperty({ format: 'date-time' })
  enrolledAt!: string;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  completedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'uuid' })
  assignedById!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'uuid' })
  paymentRequestId!: string | null;

  @ApiPropertyOptional({ type: EnrollmentStudentDto })
  student?: EnrollmentStudentDto;

  @ApiPropertyOptional({ type: EnrollmentCourseDto })
  course?: EnrollmentCourseDto;
}

export type EnrollmentRecord = Enrollment & {
  student?: { id: string; name: string; email?: string };
  course?: { id: string; title: string; slug: string };
};

export function toEnrollmentDto(enrollment: EnrollmentRecord): EnrollmentDto {
  const dto: EnrollmentDto = {
    id: enrollment.id,
    studentId: enrollment.studentId,
    courseId: enrollment.courseId,
    status: enrollment.status,
    enrolledAt: enrollment.enrolledAt.toISOString(),
    completedAt: enrollment.completedAt?.toISOString() ?? null,
    createdAt: enrollment.createdAt.toISOString(),
    assignedById: enrollment.assignedById ?? null,
    paymentRequestId: enrollment.paymentRequestId ?? null,
  };

  if (enrollment.student) {
    dto.student = {
      id: enrollment.student.id,
      name: enrollment.student.name,
      ...(enrollment.student.email ? { email: enrollment.student.email } : {}),
    };
  }

  if (enrollment.course) {
    dto.course = {
      id: enrollment.course.id,
      title: enrollment.course.title,
      slug: enrollment.course.slug,
    };
  }

  return dto;
}
