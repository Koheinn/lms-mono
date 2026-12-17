import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { FeaturedInstructorDto } from './dto/featured-instructor.dto';
import { InstructorsService } from './instructors.service';

@ApiTags('instructors')
@Controller('instructors')
export class InstructorsController {
  constructor(private readonly instructorsService: InstructorsService) {}

  @Get('featured')
  @Public()
  @ApiOperation({
    summary: 'List featured instructors',
    description:
      'Public. Active instructor accounts marked featured, ordered by featuredOrder with nulls last. courseCount includes published courses only.',
  })
  @ApiOkResponse({ type: FeaturedInstructorDto, isArray: true })
  listFeatured() {
    return this.instructorsService.listFeatured();
  }
}
