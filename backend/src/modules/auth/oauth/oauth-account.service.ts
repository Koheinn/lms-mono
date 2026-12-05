import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { OAuthProvider, UserAccountStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { PrismaService } from '../../../prisma/prisma.service';
import { CookieService } from '../services/cookie.service';
import { ReauthService } from '../services/reauth.service';
import { OAuthRedirectService } from './oauth-redirect.service';
import { OAuthStateService } from './oauth-state.service';
import { FacebookOAuthProvider } from './providers/facebook-oauth.provider';
import { GoogleOAuthProvider } from './providers/google-oauth.provider';
import {
  OAUTH_STATE_TTL_SECONDS,
  type OAuthProviderIdentity,
  type OAuthStartResult,
} from './oauth.types';

export type LinkedOAuthAccountDto = {
  provider: OAuthProvider;
  linkedAt: string;
};

@Injectable()
export class OAuthAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cookieService: CookieService,
    private readonly reauthService: ReauthService,
    private readonly stateService: OAuthStateService,
    private readonly redirectService: OAuthRedirectService,
    private readonly googleProvider: GoogleOAuthProvider,
    private readonly facebookProvider: FacebookOAuthProvider,
  ) {}

  async listLinkedAccounts(userId: string): Promise<LinkedOAuthAccountDto[]> {
    const rows = await this.prisma.oAuthAccount.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => ({
      provider: row.provider,
      linkedAt: row.createdAt.toISOString(),
    }));
  }

  async beginLink(
    userId: string,
    providerRaw: string,
    appRaw: string | undefined,
    request: Request,
    response: Response,
  ): Promise<OAuthStartResult> {
    await this.reauthService.assertRecentAuth(
      userId,
      this.cookieService.readReauthToken(
        request.cookies as Record<string, string | undefined>,
      ),
    );

    const provider = this.parseProvider(providerRaw);
    const app = this.redirectService.parseAppTarget(appRaw);
    this.redirectService.resolveSuccessRedirect(app);
    this.redirectService.resolveFailureRedirect(app);

    const existing = await this.prisma.oAuthAccount.findUnique({
      where: {
        userId_provider: { userId, provider },
      },
    });
    if (existing) {
      throw new ConflictException({
        code: 'OAUTH_ALREADY_LINKED',
        message: 'This provider is already linked to your account',
      });
    }

    const { codeVerifier, codeChallenge } = this.stateService.createPkcePair();
    const nonce = this.stateService.createNonce();
    const { stateToken, privateCookieToken, stateId } =
      await this.stateService.issueState({
        provider,
        codeVerifier,
        nonce,
        app,
        intent: 'link',
        linkUserId: userId,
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

  async linkIdentityToUser(
    userId: string,
    identity: OAuthProviderIdentity,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    const alreadyForUser = await this.prisma.oAuthAccount.findUnique({
      where: {
        userId_provider: {
          userId,
          provider: identity.provider,
        },
      },
    });
    if (alreadyForUser) {
      if (alreadyForUser.providerAccountId === identity.providerAccountId) {
        return;
      }
      throw new ConflictException({
        code: 'OAUTH_ALREADY_LINKED',
        message: 'This provider is already linked to your account',
      });
    }

    const ownedByOther = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: identity.provider,
          providerAccountId: identity.providerAccountId,
        },
      },
    });

    if (ownedByOther) {
      throw new ConflictException({
        code: 'OAUTH_IDENTITY_IN_USE',
        message: 'Unable to link this provider account',
      });
    }

    try {
      await this.prisma.oAuthAccount.create({
        data: {
          userId,
          provider: identity.provider,
          providerAccountId: identity.providerAccountId,
        },
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'OAUTH_IDENTITY_IN_USE',
          message: 'Unable to link this provider account',
        });
      }
      throw error;
    }
  }

  async unlink(
    userId: string,
    providerRaw: string,
    request: Request,
  ): Promise<{ message: string }> {
    await this.reauthService.assertRecentAuth(
      userId,
      this.cookieService.readReauthToken(
        request.cookies as Record<string, string | undefined>,
      ),
    );

    const provider = this.parseProvider(providerRaw);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { oauthAccounts: true },
    });

    if (!user || user.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    const link = user.oauthAccounts.find((account) => account.provider === provider);
    if (!link) {
      throw new BadRequestException({
        code: 'OAUTH_NOT_LINKED',
        message: 'Provider is not linked to this account',
      });
    }

    const hasPassword = Boolean(user.passwordHash);
    const remainingProviders = user.oauthAccounts.length - 1;
    if (!hasPassword && remainingProviders < 1) {
      throw new BadRequestException({
        code: 'LAST_AUTH_METHOD',
        message: 'Cannot remove the last authentication method',
      });
    }

    await this.prisma.oAuthAccount.delete({ where: { id: link.id } });
    return { message: 'Provider unlinked successfully' };
  }

  private parseProvider(raw: string): OAuthProvider {
    const value = raw.trim().toUpperCase();
    if (value === 'GOOGLE') return OAuthProvider.GOOGLE;
    if (value === 'FACEBOOK') return OAuthProvider.FACEBOOK;
    throw new BadRequestException({
      code: 'INVALID_OAUTH_PROVIDER',
      message: 'Unsupported OAuth provider',
    });
  }
}
