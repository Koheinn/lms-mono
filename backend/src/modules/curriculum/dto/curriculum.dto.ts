import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LessonContentType } from '@prisma/client';

export class LessonViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  sectionId!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty({ enum: LessonContentType })
  contentType!: LessonContentType;

  @ApiPropertyOptional({ nullable: true, type: Number })
  durationSeconds!: number | null;

  @ApiProperty()
  position!: number;

  @ApiProperty()
  isPreview!: boolean;

  @ApiProperty({
    description: 'True when contentUrl and contentBody are withheld',
  })
  locked!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  contentUrl!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  contentBody!: string | null;
}

export class SectionViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty()
  position!: number;

  @ApiProperty({ type: [LessonViewDto] })
  lessons!: LessonViewDto[];
}

export class CurriculumCourseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  status!: string;
}

export class CurriculumDto {
  @ApiProperty({ type: CurriculumCourseDto })
  course!: CurriculumCourseDto;

  @ApiProperty({ type: [SectionViewDto] })
  sections!: SectionViewDto[];
}
