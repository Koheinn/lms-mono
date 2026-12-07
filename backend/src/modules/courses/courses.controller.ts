import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { isPublicSlug } from '../../common/utils/slug.util';
import { Public } from '../auth/decorators/public.decorator';
import { CoursesService } from './courses.service';
import { CourseDto } from './dto/course.dto';
import { ListPublishedCoursesQueryDto } from './dto/list-courses.query.dto';

@ApiTags('courses')
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @Public()
  @ApiOperation({
    summary: 'List published courses',
    description: 'Public catalog. Only PUBLISHED courses are returned.',
  })
  list(@Query() query: ListPublishedCoursesQueryDto) {
    return this.coursesService.listPublished(query);
  }

  @Get(':slug')
  @Public()
  @ApiOperation({ summary: 'Get a published course by slug' })
  @ApiOkResponse({ type: CourseDto })
  getBySlug(@Param('slug') slug: string): Promise<CourseDto> {
    if (!isPublicSlug(slug)) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course not found',
      });
    }
    return this.coursesService.getPublishedBySlug(slug);
  }
}
