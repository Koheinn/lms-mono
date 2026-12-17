import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({
    example: 'Sofia Nguyen',
    description: 'Display name. Role, status, and email cannot be changed here.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    maxLength: 160,
    description: 'Public instructor headline. Instructors and admins only. Empty clears the field.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  headline?: string;

  @ApiPropertyOptional({
    maxLength: 4000,
    description: 'Public instructor bio. Instructors and admins only. Empty clears the field.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  bio?: string;

  @ApiPropertyOptional({
    maxLength: 2000,
    description: 'Public avatar URL (http or https). Instructors and admins only. Empty clears the field.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  avatarUrl?: string;
}
