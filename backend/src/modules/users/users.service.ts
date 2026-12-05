import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserAccountStatus } from '@prisma/client';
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
    if (dto.name === undefined) {
      throw new BadRequestException({
        code: 'NO_UPDATABLE_FIELDS',
        message: 'No updatable profile fields were provided',
      });
    }

    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException({
        code: 'INVALID_NAME',
        message: 'Name must not be empty',
      });
    }

    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing || existing.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { name },
      include: {
        oauthAccounts: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    return toUserProfileDto(user);
  }
}
