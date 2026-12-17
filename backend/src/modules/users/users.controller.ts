import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { User } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CsrfOriginGuard } from '../auth/guards/csrf-origin.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserProfileDto } from './dto/user-profile.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiCookieAuth('lms_access')
@Controller('users')
@UseGuards(CsrfOriginGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Get the authenticated user profile',
    description:
      'Includes linked OAuth providers (without credentials) and whether a password is set. Email change is not supported via this endpoint.',
  })
  @ApiOkResponse({ type: UserProfileDto })
  async getMe(@CurrentUser() user: User): Promise<UserProfileDto> {
    return this.usersService.getMe(user.id);
  }

  @Patch('me')
  @ApiOperation({
    summary: 'Update safe profile fields',
    description:
      'Updates display name. Instructors may also set headline, bio, and avatarUrl. Role, status, email, and featuring flags cannot be changed here.',
  })
  @ApiOkResponse({ type: UserProfileDto })
  async updateMe(
    @CurrentUser() user: User,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserProfileDto> {
    return this.usersService.updateMe(user.id, dto);
  }
}
