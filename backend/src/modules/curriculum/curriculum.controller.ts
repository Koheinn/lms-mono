import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';
import { OptionalCurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurriculumService } from './curriculum.service';
import { CurriculumDto, LessonViewDto } from './dto/curriculum.dto';

@ApiTags('curriculum')
@Controller('courses')
@Public()
@UseGuards(OptionalJwtAuthGuard)
export class CurriculumController {
  constructor(private readonly curriculumService: CurriculumService) {}

  @Get(':slug/curriculum')
  @ApiOperation({
    summary: 'Get a course curriculum',
    description:
      'Published courses are public. Lesson contentUrl and contentBody are included for preview lessons, enrolled learners, the owner, and admins. Otherwise those fields are null.',
  })
  @ApiOkResponse({ type: CurriculumDto })
  getCurriculum(@Param('slug') slug: string, @OptionalCurrentUser() viewer: User | null) {
    return this.curriculumService.getCurriculum(slug, viewer);
  }

  @Get(':slug/lessons/:lessonId')
  @ApiOperation({
    summary: 'Get one lesson',
    description: 'Hides contentUrl and contentBody when the viewer is not allowed to read them.',
  })
  @ApiOkResponse({ type: LessonViewDto })
  getLesson(
    @Param('slug') slug: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @OptionalCurrentUser() viewer: User | null,
  ) {
    return this.curriculumService.getLesson(slug, lessonId, viewer);
  }
}
