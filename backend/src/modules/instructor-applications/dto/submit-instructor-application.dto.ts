import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const fieldRules = {
  min: 20,
  max: 4000,
};

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

export class SubmitInstructorApplicationDto {
  @ApiProperty({
    example: 'BSc Computer Science; certified adult educator',
    minLength: fieldRules.min,
    maxLength: fieldRules.max,
  })
  @IsString()
  @MinLength(fieldRules.min)
  @MaxLength(fieldRules.max)
  qualifications!: string;

  @ApiProperty({
    example: '5 years teaching web development workshops',
    minLength: fieldRules.min,
    maxLength: fieldRules.max,
  })
  @IsString()
  @MinLength(fieldRules.min)
  @MaxLength(fieldRules.max)
  experience!: string;

  @ApiProperty({
    example: 'I want to help learners build practical engineering skills',
    minLength: fieldRules.min,
    maxLength: fieldRules.max,
  })
  @IsString()
  @MinLength(fieldRules.min)
  @MaxLength(fieldRules.max)
  motivation!: string;

  @ApiProperty({
    example: 'Web development',
    minLength: 3,
    maxLength: 200,
    description: 'Teaching specialty. Copied to the instructor headline on approval when headline is empty.',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  specialty!: string;

  @ApiProperty({ minimum: 0, maximum: 50, example: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50)
  yearsExperience!: number;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(2000)
  portfolioUrl?: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(2000)
  linkedInUrl?: string;

  @ApiPropertyOptional({ example: '+959123456789', maxLength: 32 })
  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsString()
  @MaxLength(32)
  phone?: string;
}
