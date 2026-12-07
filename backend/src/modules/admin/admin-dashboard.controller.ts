import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminDashboardDto, EnrollmentStatsDto } from './dto/dashboard.dto';

@ApiTags('admin')
@ApiCookieAuth('lms_access')
@Controller('admin')
@Roles(UserRole.ADMIN)
@UseGuards(CsrfOriginGuard)
export class AdminDashboardController {
  constructor(private readonly adminDashboardService: AdminDashboardService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Admin dashboard counts' })
  @ApiOkResponse({ type: AdminDashboardDto })
  dashboard() {
    return this.adminDashboardService.dashboard();
  }

  @Get('enrollments/stats')
  @ApiOperation({ summary: 'Enrollment statistics' })
  @ApiOkResponse({ type: EnrollmentStatsDto })
  enrollmentStats() {
    return this.adminDashboardService.enrollmentStats();
  }
}
