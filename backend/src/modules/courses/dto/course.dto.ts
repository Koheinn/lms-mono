import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CourseDifficulty,
  CourseStatus,
  type Course,
  type CourseCategory,
} from '@prisma/client';

export class CourseCategorySummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  isActive!: boolean;
}

export class CourseInstructorSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class CourseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  instructorId!: string;

  @ApiProperty({ format: 'uuid' })
  categoryId!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  shortDescription!: string;

  @ApiProperty()
  description!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  thumbnailUrl!: string | null;

  @ApiProperty({
    example: '0.00',
    description: '0.00 is free self-enroll. A positive price requires an approved KPay payment.',
  })
  price!: string;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Course-specific KPay account hint, when the instructor set one.',
  })
  kpayAccountHint!: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Course hint, or the platform KPAY_ACCOUNT_HINT when the course hint is empty.',
  })
  effectiveKpayHint!: string | null;

  @ApiProperty({ enum: CourseDifficulty })
  difficulty!: CourseDifficulty;

  @ApiProperty()
  language!: string;

  @ApiProperty({ enum: CourseStatus })
  status!: CourseStatus;

  @ApiPropertyOptional({ nullable: true, type: String })
  rejectionReason?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'uuid' })
  reviewedById?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  reviewedAt?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  publishedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: CourseCategorySummaryDto })
  category!: CourseCategorySummaryDto;

  @ApiProperty({ type: CourseInstructorSummaryDto })
  instructor!: CourseInstructorSummaryDto;

  @ApiProperty()
  sectionCount!: number;

  @ApiProperty()
  lessonCount!: number;

  @ApiProperty()
  enrollmentCount!: number;
}

export type CourseMapperInput = Course & {
  category: Pick<CourseCategory, 'id' | 'name' | 'slug' | 'isActive'>;
  instructor: { id: string; name: string };
  sections: Array<{ _count: { lessons: number } }>;
  _count: { sections: number; enrollments: number };
};

export function formatPrice(value: { toString(): string }): string {
  const numeric = Number(value.toString());
  if (!Number.isFinite(numeric)) {
    return '0.00';
  }
  return numeric.toFixed(2);
}

export function toCourseDto(
  course: CourseMapperInput,
  audience: 'public' | 'manage',
  options?: { kpayFallback?: string | null },
): CourseDto {
  const lessonCount = course.sections.reduce(
    (sum, section) => sum + section._count.lessons,
    0,
  );

  const kpayAccountHint = course.kpayAccountHint?.trim() || null;
  const effectiveKpayHint = kpayAccountHint || options?.kpayFallback?.trim() || null;

  const dto: CourseDto = {
    id: course.id,
    instructorId: course.instructorId,
    categoryId: course.categoryId,
    title: course.title,
    slug: course.slug,
    shortDescription: course.shortDescription,
    description: course.description,
    thumbnailUrl: course.thumbnailUrl,
    price: formatPrice(course.price),
    kpayAccountHint,
    effectiveKpayHint,
    difficulty: course.difficulty,
    language: course.language,
    status: course.status,
    publishedAt: course.publishedAt?.toISOString() ?? null,
    createdAt: course.createdAt.toISOString(),
    updatedAt: course.updatedAt.toISOString(),
    category: {
      id: course.category.id,
      name: course.category.name,
      slug: course.category.slug,
      isActive: course.category.isActive,
    },
    instructor: {
      id: course.instructor.id,
      name: course.instructor.name,
    },
    sectionCount: course._count.sections,
    lessonCount,
    enrollmentCount: course._count.enrollments,
  };

  if (audience === 'manage') {
    dto.rejectionReason = course.rejectionReason;
    dto.reviewedById = course.reviewedById;
    dto.reviewedAt = course.reviewedAt?.toISOString() ?? null;
  }

  return dto;
}
