import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole, type User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireVerifiedEmail } from '../auth/decorators/require-verified-email.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { ExamAttemptsService } from './exam-attempts.service';
import {
  AttemptDto,
  ProctorEventDto,
  ProctorEventResultDto,
  SaveAnswerDto,
  StudentExamDto,
} from './dto/exam.dto';

@ApiTags('exams')
@ApiCookieAuth('lms_access')
@Controller()
@UseGuards(CsrfOriginGuard)
export class ExamsController {
  constructor(private readonly attemptsService: ExamAttemptsService) {}

  @Get('courses/:courseId/exams')
  @Roles(UserRole.STUDENT)
  @ApiOperation({
    summary: 'List published exams for an enrolled student',
    description: 'Answer keys are never included.',
  })
  @ApiOkResponse({ type: StudentExamDto, isArray: true })
  listForCourse(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.attemptsService.listPublishedForStudent(user, courseId);
  }

  @Post('exams/:examId/attempts/start')
  @Roles(UserRole.STUDENT)
  @RequireVerifiedEmail()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Start or resume an exam attempt',
    description:
      'Requires an active enrollment. Questions are returned without correct answers. An in-progress attempt is resumed.',
  })
  @ApiCreatedResponse({ type: AttemptDto })
  start(@CurrentUser() user: User, @Param('examId', ParseUUIDPipe) examId: string) {
    return this.attemptsService.start(user, examId);
  }

  @Get('exams/attempts/:attemptId')
  @ApiOperation({
    summary: 'Get an exam attempt',
    description:
      'Students receive questions and their saved responses, never the answer key. Instructors and admins also receive the key, grades, and proctor events.',
  })
  @ApiOkResponse({ type: AttemptDto })
  getAttempt(@CurrentUser() user: User, @Param('attemptId', ParseUUIDPipe) attemptId: string) {
    return this.attemptsService.getAttempt(user, attemptId);
  }

  @Put('exams/attempts/:attemptId/answers')
  @Roles(UserRole.STUDENT)
  @RequireVerifiedEmail()
  @ApiOperation({ summary: 'Save an answer without revealing correctness' })
  saveAnswer(
    @CurrentUser() user: User,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: SaveAnswerDto,
  ) {
    return this.attemptsService.saveAnswer(user, attemptId, dto);
  }

  @Post('exams/attempts/:attemptId/submit')
  @Roles(UserRole.STUDENT)
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit an attempt',
    description: 'Returns the score percent. The answer key stays hidden from the student.',
  })
  @ApiOkResponse({ type: AttemptDto })
  submit(@CurrentUser() user: User, @Param('attemptId', ParseUUIDPipe) attemptId: string) {
    return this.attemptsService.submit(user, attemptId);
  }

  @Post('exams/attempts/:attemptId/proctor-events')
  @Roles(UserRole.STUDENT)
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record a proctoring event',
    description:
      'Increments focus, tab, or fullscreen counters. Focus losses above maxFocusLosses invalidate the attempt.',
  })
  @ApiOkResponse({ type: ProctorEventResultDto })
  proctor(
    @CurrentUser() user: User,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: ProctorEventDto,
  ) {
    return this.attemptsService.recordProctorEvent(user, attemptId, dto);
  }
}
