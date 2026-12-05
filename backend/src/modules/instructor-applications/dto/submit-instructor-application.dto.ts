import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

const fieldRules = {
  min: 20,
  max: 4000,
};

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
}
