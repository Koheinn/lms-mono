import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole, type User } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireVerifiedEmail } from '../auth/decorators/require-verified-email.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { InstructorApplicationDto } from './dto/instructor-application.dto';
import { SubmitInstructorApplicationDto } from './dto/submit-instructor-application.dto';
import { InstructorApplicationsService } from './instructor-applications.service';

@ApiTags('instructor-applications')
@ApiCookieAuth('lms_access')
@Controller('instructor-applications')
@UseGuards(CsrfOriginGuard)
export class InstructorApplicationsController {
  constructor(
    private readonly instructorApplicationsService: InstructorApplicationsService,
  ) {}

  @Post()
  @Roles(UserRole.STUDENT)
  @RequireVerifiedEmail()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Submit an instructor application',
    description:
      'Students only. Requires verified email. At most one PENDING application per student. Role elevation happens only after admin approval.',
  })
  @ApiCreatedResponse({ type: InstructorApplicationDto })
  async submit(
    @CurrentUser() user: User,
    @Body() dto: SubmitInstructorApplicationDto,
  ): Promise<InstructorApplicationDto> {
    return this.instructorApplicationsService.submit(user, dto);
  }

  @Get('me')
  @ApiOperation({
    summary: 'Get the authenticated user latest instructor application',
  })
  @ApiOkResponse({ type: InstructorApplicationDto })
  async getMine(
    @CurrentUser() user: User,
  ): Promise<InstructorApplicationDto | null> {
    return this.instructorApplicationsService.getMine(user.id);
  }
}
