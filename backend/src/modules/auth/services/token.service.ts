import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '@prisma/client';
import type { AppConfig } from '../../../config/configuration';

export type AccessTokenPayload = {
  sub: string;
  role: UserRole;
  typ: 'access';
  /** Matches User.tokenVersion for password-reset invalidation. */
  tv: number;
};

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async signAccessToken(
    userId: string,
    role: UserRole,
    tokenVersion: number,
  ): Promise<string> {
    const payload: AccessTokenPayload = {
      sub: userId,
      role,
      typ: 'access',
      tv: tokenVersion,
    };

    return this.jwtService.signAsync(payload, {
      secret: this.configService.getOrThrow<AppConfig['jwtAccessSecret']>('jwtAccessSecret'),
      expiresIn: this.configService.getOrThrow<AppConfig['jwtAccessExpiresIn']>(
        'jwtAccessExpiresIn',
      ) as `${number}${'s' | 'm' | 'h' | 'd'}`,
    });
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token, {
      secret: this.configService.getOrThrow<AppConfig['jwtAccessSecret']>('jwtAccessSecret'),
    });

    if (payload.typ !== 'access' || !payload.sub) {
      throw new Error('Invalid access token type');
    }

    return payload;
  }

  createOpaqueRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  createOpaqueActionToken(): string {
    return randomBytes(32).toString('base64url');
  }

  hashOpaqueToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  hashRefreshToken(rawToken: string): string {
    return this.hashOpaqueToken(rawToken);
  }

  createFamilyId(): string {
    return randomUUID();
  }
}
