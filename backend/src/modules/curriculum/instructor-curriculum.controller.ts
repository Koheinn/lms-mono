import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole, type User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireVerifiedEmail } from '../auth/decorators/require-verified-email.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { CurriculumService } from './curriculum.service';
import {
  CreateLessonDto,
  CreateSectionDto,
  DeletedDto,
  ReorderDto,
  UpdateLessonDto,
  UpdateSectionDto,
} from './dto/section-lesson.dto';

@ApiTags('instructor-curriculum')
@ApiCookieAuth('lms_access')
@Controller('instructor/courses')
@Roles(UserRole.INSTRUCTOR)
@RequireVerifiedEmail()
@UseGuards(CsrfOriginGuard)
export class InstructorCurriculumController {
  constructor(private readonly curriculumService: CurriculumService) {}

  @Post(':courseId/sections')
  @ApiOperation({ summary: 'Add a section to an editable course' })
  @ApiCreatedResponse({ description: 'Created section' })
  createSection(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: CreateSectionDto,
  ) {
    return this.curriculumService.createSection(user, courseId, dto.title, dto.description);
  }

  @Post(':courseId/sections/reorder')
  @ApiOperation({ summary: 'Reorder sections' })
  reorderSections(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: ReorderDto,
  ) {
    return this.curriculumService.reorderSections(user, courseId, dto.orderedIds);
  }

  @Patch(':courseId/sections/:sectionId')
  @ApiOperation({ summary: 'Update a section' })
  updateSection(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: UpdateSectionDto,
  ) {
    return this.curriculumService.updateSection(user, courseId, sectionId, dto);
  }

  @Delete(':courseId/sections/:sectionId')
  @ApiOperation({ summary: 'Delete a section and compact positions' })
  @ApiOkResponse({ type: DeletedDto })
  deleteSection(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
  ) {
    return this.curriculumService.deleteSection(user, courseId, sectionId);
  }

  @Post(':courseId/sections/:sectionId/lessons')
  @ApiOperation({ summary: 'Add a lesson to a section' })
  @ApiCreatedResponse({ description: 'Created lesson' })
  createLesson(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: CreateLessonDto,
  ) {
    return this.curriculumService.createLesson(user, courseId, sectionId, dto);
  }

  @Post(':courseId/sections/:sectionId/lessons/reorder')
  @ApiOperation({ summary: 'Reorder lessons in a section' })
  reorderLessons(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: ReorderDto,
  ) {
    return this.curriculumService.reorderLessons(user, courseId, sectionId, dto.orderedIds);
  }

  @Patch(':courseId/lessons/:lessonId')
  @ApiOperation({ summary: 'Update a lesson on an editable course' })
  updateLesson(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: UpdateLessonDto,
  ) {
    return this.curriculumService.updateLesson(user, courseId, lessonId, dto);
  }

  @Delete(':courseId/lessons/:lessonId')
  @ApiOperation({ summary: 'Delete a lesson and compact positions' })
  @ApiOkResponse({ type: DeletedDto })
  deleteLesson(
    @CurrentUser() user: User,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ) {
    return this.curriculumService.deleteLesson(user, courseId, lessonId);
  }
}
