import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RejectInstructorApplicationDto {
  @ApiPropertyOptional({
    example: 'More teaching experience required before approval',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reviewNotes?: string;
}
