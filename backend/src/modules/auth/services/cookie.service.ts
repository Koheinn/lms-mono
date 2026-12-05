import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import type { AppConfig } from '../../../config/configuration';
import { parseDurationToMs } from './duration.util';

@Injectable()
export class CookieService {
  constructor(private readonly configService: ConfigService) {}

  private baseOptions(): CookieOptions {
    const sameSite = this.configService.getOrThrow<AppConfig['cookieSameSite']>('cookieSameSite');
    // Coerce strictly — a string "false" from env would be truthy in Express cookie options.
    const secure = this.configService.getOrThrow<AppConfig['cookieSecure']>('cookieSecure') === true;
    const domain = this.configService.get<AppConfig['cookieDomain']>('cookieDomain');

    return {
      httpOnly: true,
      secure,
      sameSite,
      path: '/',
      ...(domain ? { domain } : {}),
    };
  }

  setAuthCookies(
    response: Response,
    accessToken: string,
    refreshToken: string,
  ): void {
    const accessMaxAge = parseDurationToMs(
      this.configService.getOrThrow<AppConfig['jwtAccessExpiresIn']>('jwtAccessExpiresIn'),
    );
    const refreshMaxAge = parseDurationToMs(
      this.configService.getOrThrow<AppConfig['refreshTokenExpiresIn']>(
        'refreshTokenExpiresIn',
      ),
    );

    response.cookie(
      this.configService.getOrThrow<AppConfig['accessCookieName']>('accessCookieName'),
      accessToken,
      {
        ...this.baseOptions(),
        maxAge: accessMaxAge,
      },
    );

    response.cookie(
      this.configService.getOrThrow<AppConfig['refreshCookieName']>('refreshCookieName'),
      refreshToken,
      {
        ...this.baseOptions(),
        maxAge: refreshMaxAge,
      },
    );
  }

  clearAuthCookies(response: Response): void {
    const options = this.baseOptions();
    response.clearCookie(
      this.configService.getOrThrow<AppConfig['accessCookieName']>('accessCookieName'),
      options,
    );
    response.clearCookie(
      this.configService.getOrThrow<AppConfig['refreshCookieName']>('refreshCookieName'),
      options,
    );
  }

  readRefreshToken(cookies: Record<string, string | undefined> | undefined): string | undefined {
    const name = this.configService.getOrThrow<AppConfig['refreshCookieName']>(
      'refreshCookieName',
    );
    return cookies?.[name];
  }

  readAccessToken(cookies: Record<string, string | undefined> | undefined): string | undefined {
    const name = this.configService.getOrThrow<AppConfig['accessCookieName']>('accessCookieName');
    return cookies?.[name];
  }

  /**
   * Short-lived HTTP-only cookie holding the private OAuth state (PKCE verifier + nonce).
   * SameSite=Lax is fine: start and callback are top-level navigations on the API host.
   */
  setOAuthStateCookie(
    response: Response,
    privateCookieToken: string,
    maxAgeMs: number,
  ): void {
    response.cookie('lms_oauth_state', privateCookieToken, {
      ...this.baseOptions(),
      maxAge: maxAgeMs,
    });
  }

  clearOAuthStateCookie(response: Response): void {
    response.clearCookie('lms_oauth_state', this.baseOptions());
  }

  readOAuthState(
    cookies: Record<string, string | undefined> | undefined,
  ): string | undefined {
    return cookies?.lms_oauth_state;
  }

  setReauthCookie(response: Response, token: string, maxAgeMs: number): void {
    response.cookie('lms_reauth', token, {
      ...this.baseOptions(),
      maxAge: maxAgeMs,
    });
  }

  clearReauthCookie(response: Response): void {
    response.clearCookie('lms_reauth', this.baseOptions());
  }

  readReauthToken(
    cookies: Record<string, string | undefined> | undefined,
  ): string | undefined {
    return cookies?.lms_reauth;
  }
}
