import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { AdminUsersService } from './admin-users.service';
import { AdminUserDto } from './dto/admin-user.dto';
import { ListUsersQueryDto } from './dto/list-users.query.dto';
import { UpdateFeaturedInstructorDto } from './dto/update-featured-instructor.dto';

@ApiTags('admin-users')
@ApiCookieAuth('lms_access')
@Controller('admin/users')
@Roles(UserRole.ADMIN)
@UseGuards(CsrfOriginGuard)
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Get()
  @ApiOperation({
    summary: 'List users',
    description: 'Password hashes, token versions, and session secrets are never returned.',
  })
  list(@Query() query: ListUsersQueryDto) {
    return this.adminUsersService.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user' })
  @ApiOkResponse({ type: AdminUserDto })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminUsersService.getOne(id);
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Suspend a user',
    description:
      'Cannot suspend the signed-in admin. Increments tokenVersion and revokes refresh sessions.',
  })
  @ApiOkResponse({ type: AdminUserDto })
  suspend(@CurrentUser() actor: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.adminUsersService.suspend(actor, id);
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reactivate a suspended user',
    description: 'Increments tokenVersion so previously issued access tokens stop working.',
  })
  @ApiOkResponse({ type: AdminUserDto })
  reactivate(@CurrentUser() actor: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.adminUsersService.reactivate(actor, id);
  }

  @Patch(':id/featured')
  @ApiOperation({
    summary: 'Feature or unfeature an instructor',
    description:
      'Admin only. The account must already be an instructor. Students cannot be featured. Headline, bio, and avatar are public profile fields.',
  })
  @ApiOkResponse({ type: AdminUserDto })
  updateFeatured(
    @CurrentUser() actor: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFeaturedInstructorDto,
  ) {
    return this.adminUsersService.updateFeatured(actor, id, dto);
  }
}
