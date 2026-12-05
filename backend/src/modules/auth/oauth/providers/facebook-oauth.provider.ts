import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider } from '@prisma/client';
import type { AppConfig } from '../../../../config/configuration';
import type { OAuthProviderIdentity } from '../oauth.types';

const FACEBOOK_AUTH_URL = 'https://www.facebook.com/v21.0/dialog/oauth';
const FACEBOOK_TOKEN_URL = 'https://graph.facebook.com/v21.0/oauth/access_token';
const FACEBOOK_DEBUG_URL = 'https://graph.facebook.com/debug_token';
const FACEBOOK_ME_URL = 'https://graph.facebook.com/v21.0/me';

@Injectable()
export class FacebookOAuthProvider {
  constructor(private readonly configService: ConfigService) {}

  buildAuthorizationUrl(input: {
    state: string;
    codeChallenge: string;
  }): string {
    const params = new URLSearchParams({
      client_id: this.configService.getOrThrow<AppConfig['facebookAppId']>(
        'facebookAppId',
      ),
      redirect_uri: this.configService.getOrThrow<AppConfig['facebookCallbackUrl']>(
        'facebookCallbackUrl',
      ),
      state: input.state,
      response_type: 'code',
      scope: 'email,public_profile',
      code_challenge: input.codeChallenge,
      code_challenge_method: 'S256',
    });

    return `${FACEBOOK_AUTH_URL}?${params.toString()}`;
  }

  async exchangeAndVerify(input: {
    code: string;
    codeVerifier: string;
  }): Promise<OAuthProviderIdentity> {
    const appId = this.configService.getOrThrow<AppConfig['facebookAppId']>(
      'facebookAppId',
    );
    const appSecret = this.configService.getOrThrow<AppConfig['facebookAppSecret']>(
      'facebookAppSecret',
    );
    const redirectUri = this.configService.getOrThrow<AppConfig['facebookCallbackUrl']>(
      'facebookCallbackUrl',
    );

    const tokenUrl = new URL(FACEBOOK_TOKEN_URL);
    tokenUrl.searchParams.set('client_id', appId);
    tokenUrl.searchParams.set('client_secret', appSecret);
    tokenUrl.searchParams.set('redirect_uri', redirectUri);
    tokenUrl.searchParams.set('code', input.code);
    tokenUrl.searchParams.set('code_verifier', input.codeVerifier);

    const tokenResponse = await fetch(tokenUrl);
    if (!tokenResponse.ok) {
      throw new UnauthorizedException({
        code: 'OAUTH_TOKEN_EXCHANGE_FAILED',
        message: 'OAuth authentication failed',
      });
    }

    const tokenJson = (await tokenResponse.json()) as {
      access_token?: string;
    };
    if (!tokenJson.access_token) {
      throw new UnauthorizedException({
        code: 'OAUTH_TOKEN_EXCHANGE_FAILED',
        message: 'OAuth authentication failed',
      });
    }

    await this.assertTokenBelongsToApp(tokenJson.access_token, appId, appSecret);

    const meUrl = new URL(FACEBOOK_ME_URL);
    meUrl.searchParams.set('fields', 'id,name,email');
    meUrl.searchParams.set('access_token', tokenJson.access_token);

    const meResponse = await fetch(meUrl);
    if (!meResponse.ok) {
      throw new UnauthorizedException({
        code: 'OAUTH_IDENTITY_INVALID',
        message: 'OAuth authentication failed',
      });
    }

    const profile = (await meResponse.json()) as {
      id?: string;
      name?: string;
      email?: string;
    };

    if (!profile.id) {
      throw new UnauthorizedException({
        code: 'OAUTH_IDENTITY_INVALID',
        message: 'OAuth authentication failed',
      });
    }

    // Trust decision: Graph User.email is the primary profile email when available.
    // Meta does not expose an OIDC-style email_verified claim. The deprecated
    // User.verified field means account verification (SMS/card), not mailbox ownership.
    // Therefore Facebook-sourced emails are NEVER treated as LMS-verified.
    const email = typeof profile.email === 'string' ? profile.email : null;

    return {
      provider: OAuthProvider.FACEBOOK,
      providerAccountId: profile.id,
      email,
      emailVerified: false,
      name: typeof profile.name === 'string' ? profile.name : null,
    };
  }

  private async assertTokenBelongsToApp(
    userAccessToken: string,
    appId: string,
    appSecret: string,
  ): Promise<void> {
    const debugUrl = new URL(FACEBOOK_DEBUG_URL);
    debugUrl.searchParams.set('input_token', userAccessToken);
    debugUrl.searchParams.set('access_token', `${appId}|${appSecret}`);

    const debugResponse = await fetch(debugUrl);
    if (!debugResponse.ok) {
      throw new UnauthorizedException({
        code: 'OAUTH_IDENTITY_INVALID',
        message: 'OAuth authentication failed',
      });
    }

    const debugJson = (await debugResponse.json()) as {
      data?: {
        is_valid?: boolean;
        app_id?: string;
        user_id?: string;
      };
    };

    if (
      !debugJson.data?.is_valid ||
      debugJson.data.app_id !== appId ||
      !debugJson.data.user_id
    ) {
      throw new UnauthorizedException({
        code: 'OAUTH_IDENTITY_MISMATCH',
        message: 'OAuth authentication failed',
      });
    }
  }
}
