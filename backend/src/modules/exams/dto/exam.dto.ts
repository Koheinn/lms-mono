import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExamAttemptStatus, ExamProctorEventType, ExamQuestionType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

function emptyToNull(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') return null;
  return value;
}

@ValidatorConstraint({ name: 'isAnswerKey', async: false })
export class IsAnswerKeyConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value === 'boolean') return true;
    return typeof value === 'string' && value.trim().length > 0 && value.length <= 2000;
  }

  defaultMessage(): string {
    return 'Answer must be a boolean or a non-empty string';
  }
}

export class CreateExamDto {
  @ApiProperty({ minLength: 3, maxLength: 200 })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ maxLength: 4000 })
  @IsOptional()
  @Transform(({ value }) => emptyToNull(value))
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @ApiProperty({ minimum: 1, maximum: 480, example: 60 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(480)
  durationMinutes!: number;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  opensAt?: Date | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  closesAt?: Date | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(({ value }) => emptyToNull(value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(2000)
  proctorMeetingUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  shuffleQuestions?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  oneQuestionAtATime?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireFullscreen?: boolean;

  @ApiPropertyOptional({ minimum: 0, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50)
  maxFocusLosses?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  maxAttempts?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  passingScorePercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class UpdateExamDto {
  @ApiPropertyOptional({ minLength: 3, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(({ value }) => emptyToNull(value))
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @ApiPropertyOptional({ minimum: 1, maximum: 480 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(480)
  durationMinutes?: number;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  opensAt?: Date | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  closesAt?: Date | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(({ value }) => emptyToNull(value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(2000)
  proctorMeetingUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  shuffleQuestions?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  oneQuestionAtATime?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireFullscreen?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50)
  maxFocusLosses?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  maxAttempts?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  passingScorePercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class CreateQuestionDto {
  @ApiProperty({ enum: ExamQuestionType })
  @IsEnum(ExamQuestionType)
  type!: ExamQuestionType;

  @ApiProperty({ minLength: 3, maxLength: 4000 })
  @IsString()
  @MinLength(3)
  @MaxLength(4000)
  prompt!: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  options?: string[];

  @ApiProperty({
    description: 'Multiple choice: option text. True/false: boolean. Short answer: expected text.',
    oneOf: [{ type: 'string' }, { type: 'boolean' }],
  })
  @Validate(IsAnswerKeyConstraint)
  correctAnswer!: string | boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  points?: number;
}

export class UpdateQuestionDto {
  @ApiPropertyOptional({ enum: ExamQuestionType })
  @IsOptional()
  @IsEnum(ExamQuestionType)
  type?: ExamQuestionType;

  @ApiPropertyOptional({ minLength: 3, maxLength: 4000 })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(4000)
  prompt?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  options?: string[];

  @ApiPropertyOptional({ oneOf: [{ type: 'string' }, { type: 'boolean' }] })
  @IsOptional()
  @Validate(IsAnswerKeyConstraint)
  correctAnswer?: string | boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  points?: number;
}

export class ReorderQuestionsDto {
  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('4', { each: true })
  questionIds!: string[];
}

export class SaveAnswerDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  questionId!: string;

  @ApiProperty({ oneOf: [{ type: 'string' }, { type: 'boolean' }] })
  @Validate(IsAnswerKeyConstraint)
  response!: string | boolean;
}

export class ProctorEventDto {
  @ApiProperty({ enum: ExamProctorEventType })
  @IsEnum(ExamProctorEventType)
  type!: ExamProctorEventType;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  metadata?: Record<string, unknown>;
}

export class ExamQuestionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ExamQuestionType })
  type!: ExamQuestionType;

  @ApiProperty()
  prompt!: string;

  @ApiPropertyOptional({ nullable: true, type: [String] })
  options!: string[] | null;

  @ApiPropertyOptional({
    description: 'Present for instructors and admins. Omitted for students.',
  })
  correctAnswer?: string | boolean | null;

  @ApiProperty()
  points!: number;

  @ApiProperty()
  position!: number;
}

export class ExamDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  courseId!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty()
  durationMinutes!: number;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  opensAt!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  closesAt!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  proctorMeetingUrl!: string | null;

  @ApiProperty()
  shuffleQuestions!: boolean;

  @ApiProperty()
  oneQuestionAtATime!: boolean;

  @ApiProperty()
  requireFullscreen!: boolean;

  @ApiProperty()
  maxFocusLosses!: number;

  @ApiProperty()
  maxAttempts!: number;

  @ApiProperty()
  passingScorePercent!: number;

  @ApiProperty()
  isPublished!: boolean;

  @ApiProperty()
  questionCount!: number;

  @ApiPropertyOptional({ type: [ExamQuestionDto] })
  questions?: ExamQuestionDto[];

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class StudentExamDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty()
  durationMinutes!: number;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  opensAt!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  closesAt!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  proctorMeetingUrl!: string | null;

  @ApiProperty()
  oneQuestionAtATime!: boolean;

  @ApiProperty()
  requireFullscreen!: boolean;

  @ApiProperty()
  maxFocusLosses!: number;

  @ApiProperty()
  maxAttempts!: number;

  @ApiProperty()
  passingScorePercent!: number;

  @ApiProperty()
  questionCount!: number;

  @ApiProperty()
  attemptsUsed!: number;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'uuid' })
  inProgressAttemptId!: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number })
  bestScorePercent!: number | null;
}

export class AttemptQuestionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ExamQuestionType })
  type!: ExamQuestionType;

  @ApiProperty()
  prompt!: string;

  @ApiPropertyOptional({ nullable: true, type: [String] })
  options!: string[] | null;

  @ApiProperty()
  points!: number;

  @ApiProperty()
  position!: number;

  @ApiPropertyOptional({ nullable: true })
  response!: string | boolean | null;

  @ApiPropertyOptional()
  isCorrect?: boolean | null;

  @ApiPropertyOptional()
  pointsEarned?: number | null;

  @ApiPropertyOptional()
  correctAnswer?: string | boolean | null;
}

export class ProctorEventRecordDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ExamProctorEventType })
  type!: ExamProctorEventType;

  @ApiPropertyOptional({ nullable: true })
  metadata!: unknown;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class AttemptDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  examId!: string;

  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty({ enum: ExamAttemptStatus })
  status!: ExamAttemptStatus;

  @ApiProperty({ format: 'date-time' })
  startedAt!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  submittedAt!: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number })
  scorePercent!: number | null;

  @ApiPropertyOptional({ nullable: true, type: Boolean })
  passed!: boolean | null;

  @ApiProperty()
  focusLossCount!: number;

  @ApiProperty()
  tabSwitchCount!: number;

  @ApiProperty()
  fullscreenExitCount!: number;

  @ApiProperty()
  examTitle!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  proctorMeetingUrl!: string | null;

  @ApiProperty()
  oneQuestionAtATime!: boolean;

  @ApiProperty()
  requireFullscreen!: boolean;

  @ApiProperty()
  maxFocusLosses!: number;

  @ApiProperty()
  passingScorePercent!: number;

  @ApiProperty({ type: [AttemptQuestionDto] })
  questions!: AttemptQuestionDto[];

  @ApiPropertyOptional({ type: [ProctorEventRecordDto] })
  events?: ProctorEventRecordDto[];
}

export class AttemptSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty()
  studentName!: string;

  @ApiProperty()
  studentEmail!: string;

  @ApiProperty({ enum: ExamAttemptStatus })
  status!: ExamAttemptStatus;

  @ApiProperty({ format: 'date-time' })
  startedAt!: string;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  submittedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiPropertyOptional({ nullable: true, type: Number })
  scorePercent!: number | null;

  @ApiProperty()
  focusLossCount!: number;

  @ApiProperty()
  tabSwitchCount!: number;

  @ApiProperty()
  fullscreenExitCount!: number;

  @ApiProperty()
  eventCount!: number;
}

export class ProctorEventResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ExamAttemptStatus })
  status!: ExamAttemptStatus;

  @ApiProperty()
  focusLossCount!: number;

  @ApiProperty()
  tabSwitchCount!: number;

  @ApiProperty()
  fullscreenExitCount!: number;

  @ApiProperty()
  invalidated!: boolean;
}
