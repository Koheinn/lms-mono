import {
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
import { EnrollmentDto } from './dto/enrollment.dto';
import { ListEnrollmentsQueryDto } from './dto/list-enrollments.query.dto';
import { EnrollmentsService } from './enrollments.service';

@ApiTags('enrollments')
@ApiCookieAuth('lms_access')
@Controller()
@UseGuards(CsrfOriginGuard)
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post('courses/:courseId/enroll')
  @Roles(UserRole.STUDENT)
  @RequireVerifiedEmail()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Enroll in a published course',
    description:
      'Students only. Free courses (price 0) enroll directly. Paid courses return PAYMENT_REQUIRED so the learner submits a KPay screenshot instead.',
  })
  @ApiCreatedResponse({ type: EnrollmentDto })
  enroll(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.enrollmentsService.enroll(user, courseId);
  }

  @Get('enrollments/me')
  @ApiOperation({ summary: 'List the authenticated learner enrollments' })
  listMine(@CurrentUser() user: User, @Query() query: ListEnrollmentsQueryDto) {
    return this.enrollmentsService.listMine(user, query);
  }

  @Get('enrollments/:id')
  @ApiOperation({
    summary: 'Get an enrollment',
    description: 'Visible to the learner, the course instructor, and admins.',
  })
  @ApiOkResponse({ type: EnrollmentDto })
  getOne(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.enrollmentsService.getOne(user, id);
  }
}

@ApiTags('instructor-enrollments')
@ApiCookieAuth('lms_access')
@Controller('instructor/courses')
@Roles(UserRole.INSTRUCTOR)
@UseGuards(CsrfOriginGuard)
export class InstructorEnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get(':courseId/enrollments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List enrollments for an owned course',
    description: 'Returns a safe student summary. Password hashes are never included.',
  })
  list(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Query() query: ListEnrollmentsQueryDto,
  ) {
    return this.enrollmentsService.listForInstructor(user, courseId, query);
  }
}
