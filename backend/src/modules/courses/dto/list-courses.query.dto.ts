import { ApiPropertyOptional } from '@nestjs/swagger';
import { CourseDifficulty, CourseStatus } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListPublishedCoursesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ enum: CourseDifficulty })
  @IsOptional()
  @IsEnum(CourseDifficulty)
  difficulty?: CourseDifficulty;

  @ApiPropertyOptional({ enum: ['publishedAt', 'title', 'createdAt'] })
  @IsOptional()
  @IsIn(['publishedAt', 'title', 'createdAt'])
  override sort?: string = undefined;
}

export class ListInstructorCoursesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional({ enum: ['updatedAt', 'createdAt', 'title'] })
  @IsOptional()
  @IsIn(['updatedAt', 'createdAt', 'title'])
  override sort?: string = undefined;
}

export class ListAdminCoursesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  instructorId?: string;

  @ApiPropertyOptional({ enum: ['updatedAt', 'createdAt', 'title', 'publishedAt'] })
  @IsOptional()
  @IsIn(['updatedAt', 'createdAt', 'title', 'publishedAt'])
  override sort?: string = undefined;
}
