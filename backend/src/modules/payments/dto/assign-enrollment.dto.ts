import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsUUID, MaxLength } from 'class-validator';

export class AssignEnrollmentDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ example: 'student@localhost' })
  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  studentEmail?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  courseId!: string;
}
