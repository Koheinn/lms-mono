import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
import { CoursesService } from './courses.service';
import { CourseDto } from './dto/course.dto';
import { CreateCourseDto } from './dto/create-course.dto';
import { ListInstructorCoursesQueryDto } from './dto/list-courses.query.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@ApiTags('instructor-courses')
@ApiCookieAuth('lms_access')
@Controller('instructor/courses')
@Roles(UserRole.INSTRUCTOR)
@UseGuards(CsrfOriginGuard)
export class InstructorCoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @ApiOperation({ summary: 'List courses owned by the authenticated instructor' })
  list(@CurrentUser() user: User, @Query() query: ListInstructorCoursesQueryDto) {
    return this.coursesService.listForInstructor(user, query);
  }

  @Post()
  @RequireVerifiedEmail()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Create a draft course',
    description:
      'Instructor id comes from the session. Price is forced to 0. The category must be active.',
  })
  @ApiCreatedResponse({ type: CourseDto })
  create(@CurrentUser() user: User, @Body() dto: CreateCourseDto) {
    return this.coursesService.create(user, dto);
  }

  @Get(':courseId')
  @ApiOperation({ summary: 'Get an owned course' })
  @ApiOkResponse({ type: CourseDto })
  getOne(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.coursesService.getForInstructor(user, courseId);
  }

  @Patch(':courseId')
  @RequireVerifiedEmail()
  @ApiOperation({
    summary: 'Update an owned draft or rejected course',
    description: 'Published courses must be unpublished before they can be edited.',
  })
  @ApiOkResponse({ type: CourseDto })
  update(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.coursesService.update(user, courseId, dto);
  }

  @Post(':courseId/submit')
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Submit a draft or rejected course for review' })
  @ApiOkResponse({ type: CourseDto })
  submit(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.coursesService.submit(user, courseId);
  }

  @Post(':courseId/withdraw')
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw a course that is pending review' })
  @ApiOkResponse({ type: CourseDto })
  withdraw(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.coursesService.withdraw(user, courseId);
  }

  @Post(':courseId/unpublish')
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Move a published course back to draft' })
  @ApiOkResponse({ type: CourseDto })
  unpublish(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.coursesService.unpublish(user, courseId);
  }

  @Post(':courseId/archive')
  @RequireVerifiedEmail()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive an owned course' })
  @ApiOkResponse({ type: CourseDto })
  archive(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.coursesService.archiveAsInstructor(user, courseId);
  }
}
