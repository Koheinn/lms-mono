import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig, OAuthAppTarget } from '../../../config/configuration';

@Injectable()
export class OAuthRedirectService {
  constructor(private readonly configService: ConfigService) {}

  parseAppTarget(raw: string | undefined): OAuthAppTarget {
    const value = (raw ?? 'client').trim().toLowerCase();
    if (value === 'admin' || value === 'client') {
      return value;
    }

    throw new BadRequestException({
      code: 'INVALID_OAUTH_APP',
      message: 'OAuth app target must be admin or client',
    });
  }

  resolveSuccessRedirect(app: OAuthAppTarget): string {
    const url =
      app === 'admin'
        ? this.configService.getOrThrow<AppConfig['oauthSuccessRedirectAdmin']>(
            'oauthSuccessRedirectAdmin',
          )
        : this.configService.getOrThrow<AppConfig['oauthSuccessRedirectClient']>(
            'oauthSuccessRedirectClient',
          );

    return this.assertAllowlisted(url);
  }

  resolveFailureRedirect(app: OAuthAppTarget): string {
    const url =
      app === 'admin'
        ? this.configService.getOrThrow<AppConfig['oauthFailureRedirectAdmin']>(
            'oauthFailureRedirectAdmin',
          )
        : this.configService.getOrThrow<AppConfig['oauthFailureRedirectClient']>(
            'oauthFailureRedirectClient',
          );

    return this.assertAllowlisted(url);
  }

  buildFailureRedirect(app: OAuthAppTarget, errorCode = 'oauth_failed'): string {
    const base = this.resolveFailureRedirect(app);
    const url = new URL(base);
    url.searchParams.set('error', errorCode);
    return url.toString();
  }

  assertAllowlisted(candidate: string): string {
    const allowlist = this.configService.getOrThrow<AppConfig['oauthRedirectAllowlist']>(
      'oauthRedirectAllowlist',
    );

    if (!allowlist.includes(candidate)) {
      throw new BadRequestException({
        code: 'UNSAFE_OAUTH_REDIRECT',
        message: 'Redirect destination is not allowlisted',
      });
    }

    return candidate;
  }
}
