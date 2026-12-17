import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { OAuthProvider, User, UserAccountStatus, UserRole } from '@prisma/client';
import { AuthUserDto } from '../../auth/dto/auth-user.dto';

export class LinkedProviderDto {
  @ApiProperty({ enum: ['GOOGLE', 'FACEBOOK'] })
  provider!: OAuthProvider;

  @ApiProperty({ format: 'date-time' })
  linkedAt!: string;
}

export class UserProfileDto extends AuthUserDto {
  @ApiProperty({
    description: 'Whether the account has a local password credential',
  })
  hasPassword!: boolean;

  @ApiProperty({ type: [LinkedProviderDto] })
  linkedProviders!: LinkedProviderDto[];

  @ApiPropertyOptional({ nullable: true, type: String })
  headline!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  bio!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  avatarUrl!: string | null;
}

export function toUserProfileDto(
  user: User & {
    oauthAccounts: Array<{ provider: OAuthProvider; createdAt: Date }>;
  },
): UserProfileDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
    status: user.status as UserAccountStatus,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    hasPassword: Boolean(user.passwordHash),
    linkedProviders: user.oauthAccounts.map((account) => ({
      provider: account.provider,
      linkedAt: account.createdAt.toISOString(),
    })),
    headline: user.headline ?? null,
    bio: user.bio ?? null,
    avatarUrl: user.avatarUrl ?? null,
  };
}
