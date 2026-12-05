import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider } from '@prisma/client';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { AppConfig } from '../../../../config/configuration';
import type { OAuthProviderIdentity } from '../oauth.types';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_ISSUERS = new Set([
  'https://accounts.google.com',
  'accounts.google.com',
]);

@Injectable()
export class GoogleOAuthProvider {
  private readonly jwks = createRemoteJWKSet(
    new URL('https://www.googleapis.com/oauth2/v3/certs'),
  );

  constructor(private readonly configService: ConfigService) {}

  buildAuthorizationUrl(input: {
    state: string;
    codeChallenge: string;
    nonce: string;
  }): string {
    const params = new URLSearchParams({
      client_id: this.configService.getOrThrow<AppConfig['googleClientId']>(
        'googleClientId',
      ),
      redirect_uri: this.configService.getOrThrow<AppConfig['googleCallbackUrl']>(
        'googleCallbackUrl',
      ),
      response_type: 'code',
      scope: 'openid email profile',
      state: input.state,
      code_challenge: input.codeChallenge,
      code_challenge_method: 'S256',
      nonce: input.nonce,
      access_type: 'online',
      prompt: 'select_account',
    });

    return `${GOOGLE_AUTH_URL}?${params.toString()}`;
  }

  async exchangeAndVerify(input: {
    code: string;
    codeVerifier: string;
    nonce: string;
  }): Promise<OAuthProviderIdentity> {
    const body = new URLSearchParams({
      code: input.code,
      client_id: this.configService.getOrThrow<AppConfig['googleClientId']>(
        'googleClientId',
      ),
      client_secret: this.configService.getOrThrow<AppConfig['googleClientSecret']>(
        'googleClientSecret',
      ),
      redirect_uri: this.configService.getOrThrow<AppConfig['googleCallbackUrl']>(
        'googleCallbackUrl',
      ),
      grant_type: 'authorization_code',
      code_verifier: input.codeVerifier,
    });

    const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!tokenResponse.ok) {
      throw new UnauthorizedException({
        code: 'OAUTH_TOKEN_EXCHANGE_FAILED',
        message: 'OAuth authentication failed',
      });
    }

    const tokenJson = (await tokenResponse.json()) as {
      id_token?: string;
    };

    if (!tokenJson.id_token) {
      throw new UnauthorizedException({
        code: 'OAUTH_IDENTITY_INVALID',
        message: 'OAuth authentication failed',
      });
    }

    let claims: Record<string, unknown>;
    try {
      // jose validates signature, exp, and audience; issuer + nonce checked below.
      const verified = await jwtVerify(tokenJson.id_token, this.jwks, {
        audience: this.configService.getOrThrow<AppConfig['googleClientId']>(
          'googleClientId',
        ),
        issuer: [...GOOGLE_ISSUERS],
      });
      claims = verified.payload as Record<string, unknown>;
    } catch {
      throw new UnauthorizedException({
        code: 'OAUTH_IDENTITY_INVALID',
        message: 'OAuth authentication failed',
      });
    }

    if (claims.nonce !== input.nonce) {
      throw new UnauthorizedException({
        code: 'OAUTH_NONCE_MISMATCH',
        message: 'OAuth authentication failed',
      });
    }

    const sub = typeof claims.sub === 'string' ? claims.sub : '';
    if (!sub) {
      throw new UnauthorizedException({
        code: 'OAUTH_IDENTITY_INVALID',
        message: 'OAuth authentication failed',
      });
    }

    const email = typeof claims.email === 'string' ? claims.email : null;
    const emailVerified = claims.email_verified === true;
    const name = typeof claims.name === 'string' ? claims.name : null;

    return {
      provider: OAuthProvider.GOOGLE,
      providerAccountId: sub,
      email,
      emailVerified,
      name,
    };
  }
}
