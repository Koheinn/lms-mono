import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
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
import { ExamsService } from './exams.service';
import {
  AttemptDto,
  AttemptSummaryDto,
  CreateExamDto,
  CreateQuestionDto,
  ExamDto,
  ExamQuestionDto,
  ReorderQuestionsDto,
  UpdateExamDto,
  UpdateQuestionDto,
} from './dto/exam.dto';

@ApiTags('instructor-exams')
@ApiCookieAuth('lms_access')
@Controller('instructor/courses/:courseId/exams')
@Roles(UserRole.INSTRUCTOR)
@UseGuards(CsrfOriginGuard)
export class InstructorCourseExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Get()
  @ApiOperation({
    summary: 'List exams for an owned course',
    description: 'Draft, rejected, and published courses. Includes answer keys.',
  })
  @ApiOkResponse({ type: ExamDto, isArray: true })
  list(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.examsService.listForCourse(user, courseId);
  }

  @Post()
  @RequireVerifiedEmail()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create an exam on an owned course' })
  @ApiCreatedResponse({ type: ExamDto })
  create(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: CreateExamDto,
  ) {
    return this.examsService.create(user, courseId, dto);
  }
}

@ApiTags('instructor-exams')
@ApiCookieAuth('lms_access')
@Controller('instructor/exams')
@Roles(UserRole.INSTRUCTOR)
@UseGuards(CsrfOriginGuard)
export class InstructorExamsController {
  constructor(
    private readonly examsService: ExamsService,
    private readonly attemptsService: ExamAttemptsService,
  ) {}

  @Get(':examId/attempts')
  @ApiOperation({
    summary: 'List attempts for an owned exam',
    description: 'Includes proctor event counts. Answer keys are on the attempt detail.',
  })
  @ApiOkResponse({ type: AttemptSummaryDto, isArray: true })
  listAttempts(
    @CurrentUser() user: User,
    @Param('examId', ParseUUIDPipe) examId: string,
  ) {
    return this.attemptsService.listForInstructor(user, examId);
  }

  @Get(':examId/attempts/:attemptId')
  @ApiOperation({
    summary: 'Review one attempt',
    description: 'Includes the answer key, graded responses, and proctor events.',
  })
  @ApiOkResponse({ type: AttemptDto })
  async getAttempt(
    @CurrentUser() user: User,
    @Param('examId', ParseUUIDPipe) examId: string,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
  ) {
    const attempt = await this.attemptsService.getAttempt(user, attemptId);
    if (attempt.examId !== examId) {
      throw new NotFoundException({
        code: 'ATTEMPT_NOT_FOUND',
        message: 'Exam attempt not found',
      });
    }
    return attempt;
  }

  @Get(':examId')
  @ApiOperation({ summary: 'Get an owned exam, including answer keys' })
  @ApiOkResponse({ type: ExamDto })
  getOne(@CurrentUser() user: User, @Param('examId', ParseUUIDPipe) examId: string) {
    return this.examsService.getOne(user, examId);
  }

  @Patch(':examId')
  @RequireVerifiedEmail()
  @ApiOperation({ summary: 'Update an owned exam' })
  @ApiOkResponse({ type: ExamDto })
  update(
    @CurrentUser() user: User,
    @Param('examId', ParseUUIDPipe) examId: string,
    @Body() dto: UpdateExamDto,
  ) {
    return this.examsService.update(user, examId, dto);
  }

  @Delete(':examId')
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an owned exam and its attempts' })
  @ApiNoContentResponse()
  async remove(@CurrentUser() user: User, @Param('examId', ParseUUIDPipe) examId: string) {
    await this.examsService.remove(user, examId);
  }

  @Post(':examId/questions')
  @RequireVerifiedEmail()
  @ApiOperation({ summary: 'Add a question' })
  @ApiCreatedResponse({ type: ExamQuestionDto })
  addQuestion(
    @CurrentUser() user: User,
    @Param('examId', ParseUUIDPipe) examId: string,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.examsService.addQuestion(user, examId, dto);
  }

  @Post(':examId/questions/reorder')
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reorder every question on an exam' })
  @ApiOkResponse({ type: ExamDto })
  reorder(
    @CurrentUser() user: User,
    @Param('examId', ParseUUIDPipe) examId: string,
    @Body() dto: ReorderQuestionsDto,
  ) {
    return this.examsService.reorderQuestions(user, examId, dto.questionIds);
  }

  @Patch(':examId/questions/:questionId')
  @RequireVerifiedEmail()
  @ApiOperation({ summary: 'Update a question' })
  @ApiOkResponse({ type: ExamQuestionDto })
  updateQuestion(
    @CurrentUser() user: User,
    @Param('examId', ParseUUIDPipe) examId: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() dto: UpdateQuestionDto,
  ) {
    return this.examsService.updateQuestion(user, examId, questionId, dto);
  }

  @Delete(':examId/questions/:questionId')
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a question' })
  @ApiNoContentResponse()
  async removeQuestion(
    @CurrentUser() user: User,
    @Param('examId', ParseUUIDPipe) examId: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
  ) {
    await this.examsService.removeQuestion(user, examId, questionId);
  }
}
