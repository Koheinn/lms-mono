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
import { UserRole, type User } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { InstructorApplicationDto } from './dto/instructor-application.dto';
import { ListInstructorApplicationsQueryDto } from './dto/list-instructor-applications.query.dto';
import { RejectInstructorApplicationDto } from './dto/reject-instructor-application.dto';
import { InstructorApplicationsService } from './instructor-applications.service';

@ApiTags('admin-instructor-applications')
@ApiCookieAuth('lms_access')
@Controller('admin/instructor-applications')
@Roles(UserRole.ADMIN)
@UseGuards(CsrfOriginGuard)
export class AdminInstructorApplicationsController {
  constructor(
    private readonly instructorApplicationsService: InstructorApplicationsService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List instructor applications',
    description: 'Admin only. Supports status filter and pagination.',
  })
  async list(@Query() query: ListInstructorApplicationsQueryDto) {
    return this.instructorApplicationsService.listForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get instructor application details' })
  @ApiOkResponse({ type: InstructorApplicationDto })
  async getOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<InstructorApplicationDto> {
    return this.instructorApplicationsService.getForAdmin(id);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Approve a pending instructor application',
    description:
      'Atomically marks the application APPROVED and elevates the applicant from STUDENT to INSTRUCTOR. Concurrent reviews conflict safely.',
  })
  @ApiOkResponse({ type: InstructorApplicationDto })
  async approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() reviewer: User,
  ): Promise<InstructorApplicationDto> {
    return this.instructorApplicationsService.approve(id, reviewer);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Reject a pending instructor application',
    description:
      'Marks the application REJECTED with optional review notes. Applicant remains STUDENT.',
  })
  @ApiOkResponse({ type: InstructorApplicationDto })
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() reviewer: User,
    @Body() dto: RejectInstructorApplicationDto,
  ): Promise<InstructorApplicationDto> {
    return this.instructorApplicationsService.reject(id, reviewer, dto);
  }
}
