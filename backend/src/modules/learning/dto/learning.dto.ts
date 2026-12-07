import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EnrollmentStatus } from '@prisma/client';

export class LearningCourseSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  slug!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  thumbnailUrl!: string | null;
}

export class LearningSummaryDto {
  @ApiProperty({ format: 'uuid' })
  enrollmentId!: string;

  @ApiProperty({ type: LearningCourseSummaryDto })
  course!: LearningCourseSummaryDto;

  @ApiProperty({ enum: EnrollmentStatus })
  status!: EnrollmentStatus;

  @ApiProperty({ format: 'date-time' })
  enrolledAt!: string;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  completedAt!: string | null;

  @ApiProperty()
  lessonsTotal!: number;

  @ApiProperty()
  lessonsCompleted!: number;

  @ApiProperty()
  percentComplete!: number;
}

export class LessonProgressItemDto {
  @ApiProperty({ format: 'uuid' })
  lessonId!: string;

  @ApiProperty({ format: 'uuid' })
  sectionId!: string;

  @ApiProperty()
  sectionTitle!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  position!: number;

  @ApiProperty()
  sectionPosition!: number;

  @ApiProperty()
  isCompleted!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  completedAt!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  lastAccessedAt!: string | null;
}

export class CourseProgressDto extends LearningSummaryDto {
  @ApiProperty({ format: 'uuid' })
  courseId!: string;

  @ApiProperty({ type: [LessonProgressItemDto] })
  lessons!: LessonProgressItemDto[];
}
