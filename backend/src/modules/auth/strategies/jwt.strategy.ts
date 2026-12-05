import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import type { AppConfig } from '../../../config/configuration';
import { AuthService } from '../auth.service';
import type { AccessTokenPayload } from '../services/token.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    const cookieName = configService.getOrThrow<AppConfig['accessCookieName']>(
      'accessCookieName',
    );

    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          const cookies = request.cookies as Record<string, string | undefined> | undefined;
          return cookies?.[cookieName] ?? null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<AppConfig['jwtAccessSecret']>('jwtAccessSecret'),
    });
  }

  async validate(payload: AccessTokenPayload) {
    if (payload.typ !== 'access' || !payload.sub) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    return this.authService.validateUserForAccess(payload.sub, payload.tv);
  }
}
