import {
  Body,
  Controller,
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
import { UserRole, type User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { CoursesService } from './courses.service';
import { CourseDto } from './dto/course.dto';
import { ListAdminCoursesQueryDto } from './dto/list-courses.query.dto';
import { RejectCourseDto } from './dto/reject-course.dto';

@ApiTags('admin-courses')
@ApiCookieAuth('lms_access')
@Controller('admin/courses')
@Roles(UserRole.ADMIN)
@UseGuards(CsrfOriginGuard)
export class AdminCoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @ApiOperation({ summary: 'List courses for moderation' })
  list(@Query() query: ListAdminCoursesQueryDto) {
    return this.coursesService.listForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a course for moderation' })
  @ApiOkResponse({ type: CourseDto })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.coursesService.getForAdmin(id);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Approve a course pending review',
    description:
      'Claims the row with updateMany. Self-review is forbidden. Price stays 0.',
  })
  @ApiOkResponse({ type: CourseDto })
  approve(@CurrentUser() reviewer: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.coursesService.approve(reviewer, id);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Reject a course pending review' })
  @ApiOkResponse({ type: CourseDto })
  reject(
    @CurrentUser() reviewer: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectCourseDto,
  ) {
    return this.coursesService.reject(reviewer, id, dto);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a course' })
  @ApiOkResponse({ type: CourseDto })
  archive(@CurrentUser() reviewer: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.coursesService.archiveAsAdmin(reviewer, id);
  }
}
