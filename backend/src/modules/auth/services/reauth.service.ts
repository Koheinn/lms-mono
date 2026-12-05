import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, jwtVerify } from 'jose';
import type { AppConfig } from '../../../config/configuration';
import { REAUTH_COOKIE, REAUTH_TTL_SECONDS } from '../oauth/oauth.types';

@Injectable()
export class ReauthService {
  constructor(private readonly configService: ConfigService) {}

  async issueToken(userId: string): Promise<string> {
    return new SignJWT({ typ: 'reauth', sub: userId })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(`${REAUTH_TTL_SECONDS}s`)
      .setSubject(userId)
      .sign(this.secret());
  }

  async assertRecentAuth(
    userId: string,
    reauthToken: string | undefined,
  ): Promise<void> {
    if (!reauthToken) {
      throw new UnauthorizedException({
        code: 'REAUTH_REQUIRED',
        message: 'Recent authentication is required for this action',
      });
    }

    try {
      const verified = await jwtVerify(reauthToken, this.secret(), {
        algorithms: ['HS256'],
      });
      const payload = verified.payload as { typ?: string; sub?: string };
      if (payload.typ !== 'reauth' || payload.sub !== userId) {
        throw new Error('mismatch');
      }
    } catch {
      throw new UnauthorizedException({
        code: 'REAUTH_REQUIRED',
        message: 'Recent authentication is required for this action',
      });
    }
  }

  cookieName(): string {
    return REAUTH_COOKIE;
  }

  ttlMs(): number {
    return REAUTH_TTL_SECONDS * 1000;
  }

  private secret(): Uint8Array {
    return new TextEncoder().encode(
      this.configService.getOrThrow<AppConfig['jwtAccessSecret']>('jwtAccessSecret'),
    );
  }
}
