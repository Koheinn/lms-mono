import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireVerifiedEmail } from '../auth/decorators/require-verified-email.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { CourseProgressDto } from './dto/learning.dto';
import { LearningService } from './learning.service';

@ApiTags('learning')
@ApiCookieAuth('lms_access')
@Controller('learning')
@UseGuards(CsrfOriginGuard)
export class LearningController {
  constructor(private readonly learningService: LearningService) {}

  @Get('me')
  @ApiOperation({ summary: 'List the authenticated learner course progress' })
  listMine(@CurrentUser() user: User, @Query() query: PaginationQueryDto) {
    return this.learningService.listMine(user, query.page, query.pageSize);
  }

  @Get('courses/:courseId/progress')
  @ApiOperation({ summary: 'Get lesson-by-lesson progress for an enrollment' })
  @ApiOkResponse({ type: CourseProgressDto })
  getProgress(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.learningService.getCourseProgress(user, courseId);
  }

  @Post('courses/:courseId/lessons/:lessonId/complete')
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Mark a lesson complete',
    description:
      'Idempotent. When every lesson in the course is complete, the enrollment becomes COMPLETED.',
  })
  @ApiOkResponse({ type: CourseProgressDto })
  complete(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ) {
    return this.learningService.completeLesson(user, courseId, lessonId);
  }

  @Delete('courses/:courseId/lessons/:lessonId/complete')
  @RequireVerifiedEmail()
  @ApiOperation({
    summary: 'Clear lesson completion',
    description: 'Idempotent. A completed course returns to ACTIVE.',
  })
  @ApiOkResponse({ type: CourseProgressDto })
  uncomplete(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ) {
    return this.learningService.uncompleteLesson(user, courseId, lessonId);
  }
}
