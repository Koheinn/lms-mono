import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentRequestStatus, type PaymentRequest } from '@prisma/client';
import { formatPrice } from '../../courses/dto/course.dto';

export class PaymentStudentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;
}

export class PaymentCourseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  slug!: string;
}

export class PaymentRequestDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty({ format: 'uuid' })
  courseId!: string;

  @ApiProperty({ example: '25.00' })
  amount!: string;

  @ApiProperty({ description: 'https URL or data:image URL of the KPay screenshot.' })
  screenshotUrl!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  transactionNote!: string | null;

  @ApiProperty({ enum: PaymentRequestStatus })
  status!: PaymentRequestStatus;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'uuid' })
  reviewedById!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  reviewedAt!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  reviewNotes!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiPropertyOptional({ type: PaymentStudentDto })
  student?: PaymentStudentDto;

  @ApiPropertyOptional({ type: PaymentCourseDto })
  course?: PaymentCourseDto;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'uuid' })
  enrollmentId?: string | null;
}

export type PaymentRequestRecord = PaymentRequest & {
  student?: { id: string; name: string; email: string };
  course?: { id: string; title: string; slug: string };
  enrollment?: { id: string } | null;
};

export function toPaymentRequestDto(row: PaymentRequestRecord): PaymentRequestDto {
  const dto: PaymentRequestDto = {
    id: row.id,
    studentId: row.studentId,
    courseId: row.courseId,
    amount: formatPrice(row.amount),
    screenshotUrl: row.screenshotUrl,
    transactionNote: row.transactionNote,
    status: row.status,
    reviewedById: row.reviewedById,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    reviewNotes: row.reviewNotes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };

  if (row.student) {
    dto.student = {
      id: row.student.id,
      name: row.student.name,
      email: row.student.email,
    };
  }
  if (row.course) {
    dto.course = {
      id: row.course.id,
      title: row.course.title,
      slug: row.course.slug,
    };
  }
  if (row.enrollment) {
    dto.enrollmentId = row.enrollment.id;
  }

  return dto;
}
