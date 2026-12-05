import {
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { OAuthProvider, User, UserAccountStatus, UserRole } from '@prisma/client';
import type { Request, Response } from 'express';
import { PrismaService } from '../../../prisma/prisma.service';
import type { OAuthAppTarget } from '../../../config/configuration';
import { AuthService } from '../auth.service';
import { CookieService } from '../services/cookie.service';
import { OAuthAccountService } from './oauth-account.service';
import { OAuthRedirectService } from './oauth-redirect.service';
import { OAuthStateService } from './oauth-state.service';
import { FacebookOAuthProvider } from './providers/facebook-oauth.provider';
import { GoogleOAuthProvider } from './providers/google-oauth.provider';
import {
  OAUTH_STATE_TTL_SECONDS,
  type OAuthProviderIdentity,
  type OAuthStartResult,
} from './oauth.types';

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly cookieService: CookieService,
    private readonly stateService: OAuthStateService,
    private readonly redirectService: OAuthRedirectService,
    private readonly googleProvider: GoogleOAuthProvider,
    private readonly facebookProvider: FacebookOAuthProvider,
    private readonly oauthAccountService: OAuthAccountService,
  ) {}

  async beginGoogle(appRaw: string | undefined, response: Response): Promise<OAuthStartResult> {
    return this.begin(OAuthProvider.GOOGLE, appRaw, response);
  }

  async beginFacebook(
    appRaw: string | undefined,
    response: Response,
  ): Promise<OAuthStartResult> {
    return this.begin(OAuthProvider.FACEBOOK, appRaw, response);
  }

  async handleGoogleCallback(
    query: Record<string, string | undefined>,
    request: Request,
    response: Response,
  ): Promise<string> {
    return this.handleCallback(OAuthProvider.GOOGLE, query, request, response);
  }

  async handleFacebookCallback(
    query: Record<string, string | undefined>,
    request: Request,
    response: Response,
  ): Promise<string> {
    return this.handleCallback(OAuthProvider.FACEBOOK, query, request, response);
  }

  /**
   * Resolves a verified provider identity to a local user.
   * Does not auto-link on email match; that requires an authenticated link flow (follow-up).
   */
  async resolveUserFromProviderIdentity(
    identity: OAuthProviderIdentity,
  ): Promise<User> {
    const existingLink = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: identity.provider,
          providerAccountId: identity.providerAccountId,
        },
      },
      include: { user: true },
    });

    if (existingLink) {
      if (existingLink.user.status !== UserAccountStatus.ACTIVE) {
        throw new UnauthorizedException({
          code: 'ACCOUNT_SUSPENDED',
          message: 'Account is not allowed to authenticate',
        });
      }
      return existingLink.user;
    }

    // New accounts need an email for the unique User.email column. Provider
    // attestation of verification is required only to set emailVerifiedAt.
    // Facebook never attests verification; Google does via email_verified.
    if (!identity.email) {
      throw new UnauthorizedException({
        code: 'OAUTH_EMAIL_REQUIRED',
        message: 'OAuth authentication failed',
      });
    }

    const email = this.authService.normalizeEmail(identity.email);
    const emailOwner = await this.prisma.user.findUnique({ where: { email } });
    if (emailOwner) {
      // Do not reveal whether the email exists; do not auto-link.
      throw new UnauthorizedException({
        code: 'OAUTH_ACCOUNT_LINK_REQUIRED',
        message: 'OAuth authentication failed',
      });
    }

    const displayName =
      identity.name?.trim() ||
      email.split('@')[0] ||
      'Learner';

    try {
      return await this.prisma.$transaction(async (tx) => {
        return tx.user.create({
          data: {
            name: displayName.slice(0, 100),
            email,
            role: UserRole.STUDENT,
            status: UserAccountStatus.ACTIVE,
            emailVerifiedAt: identity.emailVerified ? new Date() : null,
            passwordHash: null,
            oauthAccounts: {
              create: {
                provider: identity.provider,
                providerAccountId: identity.providerAccountId,
              },
            },
          },
        });
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        const racedLink = await this.prisma.oAuthAccount.findUnique({
          where: {
            provider_providerAccountId: {
              provider: identity.provider,
              providerAccountId: identity.providerAccountId,
            },
          },
          include: { user: true },
        });
        if (racedLink?.user.status === UserAccountStatus.ACTIVE) {
          return racedLink.user;
        }

        throw new UnauthorizedException({
          code: 'OAUTH_ACCOUNT_LINK_REQUIRED',
          message: 'OAuth authentication failed',
        });
      }
      throw error;
    }
  }

  private async begin(
    provider: OAuthProvider,
    appRaw: string | undefined,
    response: Response,
  ): Promise<OAuthStartResult> {
    const app = this.redirectService.parseAppTarget(appRaw);
    // Validate redirects exist in allowlist up front.
    this.redirectService.resolveSuccessRedirect(app);
    this.redirectService.resolveFailureRedirect(app);

    const { codeVerifier, codeChallenge } = this.stateService.createPkcePair();
    const nonce = this.stateService.createNonce();
    const { stateToken, privateCookieToken, stateId } =
      await this.stateService.issueState({
        provider,
        codeVerifier,
        nonce,
        app,
        intent: 'login',
      });

    this.cookieService.setOAuthStateCookie(
      response,
      privateCookieToken,
      OAUTH_STATE_TTL_SECONDS * 1000,
    );

    const authorizationUrl =
      provider === OAuthProvider.GOOGLE
        ? this.googleProvider.buildAuthorizationUrl({
            state: stateToken,
            codeChallenge,
            nonce,
          })
        : this.facebookProvider.buildAuthorizationUrl({
            state: stateToken,
            codeChallenge,
          });

    return { authorizationUrl, stateToken, stateId };
  }

  private async handleCallback(
    expectedProvider: OAuthProvider,
    query: Record<string, string | undefined>,
    request: Request,
    response: Response,
  ): Promise<string> {
    const cookieStateId = this.cookieService.readOAuthState(
      request.cookies as Record<string, string | undefined>,
    );

    let app: OAuthAppTarget = 'client';
    let intent: 'login' | 'link' = 'login';

    try {
      if (query.error) {
        throw new UnauthorizedException({
          code: 'OAUTH_PROVIDER_DENIED',
          message: 'OAuth authentication failed',
        });
      }

      const statePayload = await this.stateService.consumeState(
        query.state,
        cookieStateId,
      );
      app = statePayload.app;
      intent = statePayload.intent ?? 'login';
      this.cookieService.clearOAuthStateCookie(response);

      if (statePayload.provider !== expectedProvider) {
        throw new UnauthorizedException({
          code: 'OAUTH_PROVIDER_MISMATCH',
          message: 'OAuth authentication failed',
        });
      }

      if (!query.code) {
        throw new UnauthorizedException({
          code: 'OAUTH_CODE_MISSING',
          message: 'OAuth authentication failed',
        });
      }

      const identity =
        expectedProvider === OAuthProvider.GOOGLE
          ? await this.googleProvider.exchangeAndVerify({
              code: query.code,
              codeVerifier: statePayload.codeVerifier,
              nonce: statePayload.nonce,
            })
          : await this.facebookProvider.exchangeAndVerify({
              code: query.code,
              codeVerifier: statePayload.codeVerifier,
            });

      if (identity.provider !== expectedProvider) {
        throw new UnauthorizedException({
          code: 'OAUTH_IDENTITY_MISMATCH',
          message: 'OAuth authentication failed',
        });
      }

      if (intent === 'link') {
        if (!statePayload.linkUserId) {
          throw new UnauthorizedException({
            code: 'OAUTH_LINK_INTENT_REQUIRED',
            message: 'OAuth linking failed',
          });
        }

        await this.oauthAccountService.linkIdentityToUser(
          statePayload.linkUserId,
          identity,
        );

        const success = new URL(this.redirectService.resolveSuccessRedirect(app));
        success.searchParams.set('oauth', 'linked');
        success.searchParams.set(
          'provider',
          expectedProvider.toLowerCase(),
        );
        return success.toString();
      }

      if (intent !== 'login') {
        throw new UnauthorizedException({
          code: 'INVALID_OAUTH_STATE',
          message: 'OAuth authentication failed',
        });
      }

      const user = await this.resolveUserFromProviderIdentity(identity);
      await this.authService.establishSession(user, response);
      return this.redirectService.resolveSuccessRedirect(app);
    } catch (error) {
      this.cookieService.clearOAuthStateCookie(response);
      this.logger.warn(
        `OAuth callback failed for ${expectedProvider}: ${
          error instanceof Error ? error.message : 'unknown'
        }`,
      );
      return this.redirectService.buildFailureRedirect(
        app,
        intent === 'link' ? 'oauth_link_failed' : 'oauth_failed',
      );
    }
  }
}
