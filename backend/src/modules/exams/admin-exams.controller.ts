import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { ExamDto } from './dto/exam.dto';
import { ExamsService } from './exams.service';

@ApiTags('admin-exams')
@ApiCookieAuth('lms_access')
@Controller('admin/courses/:courseId/exams')
@Roles(UserRole.ADMIN)
@UseGuards(CsrfOriginGuard)
export class AdminExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Get()
  @ApiOperation({
    summary: 'List exams on a course',
    description: 'Admin view includes question prompts and answer keys.',
  })
  @ApiOkResponse({ type: ExamDto, isArray: true })
  list(@Param('courseId', ParseUUIDPipe) courseId: string) {
    return this.examsService.listForAdmin(courseId);
  }
}
