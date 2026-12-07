import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { CategoriesService } from './categories.service';
import { ListCategoriesQueryDto } from './dto/list-categories.query.dto';

@ApiTags('categories')
@Controller('categories')
@Public()
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({
    summary: 'List active course categories',
    description: 'Public. Inactive categories are omitted. Supports q and pagination.',
  })
  @ApiOkResponse({ description: 'Paginated active categories' })
  list(@Query() query: ListCategoriesQueryDto) {
    return this.categoriesService.listPublic(query);
  }
}
