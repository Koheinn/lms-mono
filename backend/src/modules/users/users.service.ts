import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserAccountStatus, UserRole, type Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { UpdateProfileDto } from './dto/update-profile.dto';
import { toUserProfileDto, type UserProfileDto } from './dto/user-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string): Promise<UserProfileDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        oauthAccounts: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!user || user.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    return toUserProfileDto(user);
  }

  async updateMe(userId: string, dto: UpdateProfileDto): Promise<UserProfileDto> {
    const touchesPublicProfile =
      dto.headline !== undefined || dto.bio !== undefined || dto.avatarUrl !== undefined;
    if (dto.name === undefined && !touchesPublicProfile) {
      throw new BadRequestException({
        code: 'NO_UPDATABLE_FIELDS',
        message: 'No updatable profile fields were provided',
      });
    }

    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing || existing.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    if (
      touchesPublicProfile &&
      existing.role !== UserRole.INSTRUCTOR &&
      existing.role !== UserRole.ADMIN
    ) {
      throw new ForbiddenException({
        code: 'INSTRUCTOR_PROFILE_ONLY',
        message: 'Only instructors can update headline, bio, and avatar',
      });
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException({
          code: 'INVALID_NAME',
          message: 'Name must not be empty',
        });
      }
      data.name = name;
    }
    if (dto.headline !== undefined) {
      data.headline = dto.headline.trim() || null;
    }
    if (dto.bio !== undefined) {
      data.bio = dto.bio.trim() || null;
    }
    if (dto.avatarUrl !== undefined) {
      data.avatarUrl = this.optionalAvatarUrl(dto.avatarUrl);
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      include: {
        oauthAccounts: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    return toUserProfileDto(user);
  }

  private optionalAvatarUrl(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return null;
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new BadRequestException({
        code: 'INVALID_AVATAR_URL',
        message: 'Avatar must be an http(s) URL',
      });
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new BadRequestException({
        code: 'INVALID_AVATAR_URL',
        message: 'Avatar must be an http(s) URL',
      });
    }
    return trimmed;
  }
}
