import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { UserRole, type User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { CategoriesService } from './categories.service';
import { CategoryDeleteResultDto, CategoryDto } from './dto/category.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { ListAdminCategoriesQueryDto } from './dto/list-categories.query.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@ApiTags('admin-categories')
@ApiCookieAuth('lms_access')
@Controller('admin/categories')
@Roles(UserRole.ADMIN)
@UseGuards(CsrfOriginGuard)
export class AdminCategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({
    summary: 'List categories',
    description: 'Admin. Includes inactive categories. Supports q, isActive, and pagination.',
  })
  list(@Query() query: ListAdminCategoriesQueryDto) {
    return this.categoriesService.listAdmin(query);
  }

  @Post()
  @ApiOperation({ summary: 'Create a category' })
  @ApiCreatedResponse({ type: CategoryDto })
  create(@CurrentUser() actor: User, @Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(actor, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a category' })
  @ApiOkResponse({ type: CategoryDto })
  update(
    @CurrentUser() actor: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(actor, id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete or deactivate a category',
    description:
      'Hard-deletes the category when no courses reference it. Otherwise deactivates it.',
  })
  @ApiOkResponse({ type: CategoryDeleteResultDto })
  remove(@CurrentUser() actor: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.remove(actor, id);
  }
}
