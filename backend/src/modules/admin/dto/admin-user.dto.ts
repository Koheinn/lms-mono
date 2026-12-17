import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  OAuthProvider,
  UserAccountStatus,
  UserRole,
} from '@prisma/client';

export class AdminLinkedProviderDto {
  @ApiProperty({ enum: ['GOOGLE', 'FACEBOOK'] })
  provider!: OAuthProvider;

  @ApiProperty({ format: 'date-time' })
  linkedAt!: string;
}

export class AdminUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ enum: ['ADMIN', 'INSTRUCTOR', 'STUDENT'] })
  role!: UserRole;

  @ApiProperty({ enum: ['ACTIVE', 'SUSPENDED'] })
  status!: UserAccountStatus;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  emailVerifiedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiProperty()
  hasPassword!: boolean;

  @ApiPropertyOptional({ type: [AdminLinkedProviderDto] })
  linkedProviders?: AdminLinkedProviderDto[];

  @ApiPropertyOptional()
  enrollmentCount?: number;

  @ApiPropertyOptional()
  coursesTaughtCount?: number;

  @ApiPropertyOptional({ nullable: true, type: String })
  headline!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  bio!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  avatarUrl!: string | null;

  @ApiProperty()
  isFeatured!: boolean;

  @ApiPropertyOptional({ nullable: true, type: Number })
  featuredOrder!: number | null;
}

export type AdminUserRecord = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserAccountStatus;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  passwordHash?: string | null;
  headline?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  isFeatured?: boolean;
  featuredOrder?: number | null;
  oauthAccounts?: Array<{ provider: OAuthProvider; createdAt: Date }>;
  _count?: { enrollments: number; coursesTaught: number };
};

/** Maps a user row to a safe admin DTO. Password hashes are never copied. */
export function toAdminUserDto(user: AdminUserRecord): AdminUserDto {
  const dto: AdminUserDto = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    hasPassword: Boolean(user.passwordHash),
    headline: user.headline ?? null,
    bio: user.bio ?? null,
    avatarUrl: user.avatarUrl ?? null,
    isFeatured: user.isFeatured ?? false,
    featuredOrder: user.featuredOrder ?? null,
  };

  if (user.oauthAccounts) {
    dto.linkedProviders = user.oauthAccounts.map((account) => ({
      provider: account.provider,
      linkedAt: account.createdAt.toISOString(),
    }));
  }

  if (user._count) {
    dto.enrollmentCount = user._count.enrollments;
    dto.coursesTaughtCount = user._count.coursesTaught;
  }

  return dto;
}
