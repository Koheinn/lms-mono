import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { OAuthProvider, UserAccountStatus, UserRole } from '@prisma/client';
import { CookieService } from '../services/cookie.service';
import { ReauthService } from '../services/reauth.service';
import { OAuthAccountService } from './oauth-account.service';
import { OAuthRedirectService } from './oauth-redirect.service';
import { OAuthStateService } from './oauth-state.service';
import { FacebookOAuthProvider } from './providers/facebook-oauth.provider';
import { GoogleOAuthProvider } from './providers/google-oauth.provider';

describe('OAuthAccountService', () => {
  const prisma = {
    oAuthAccount: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  };

  const cookieService = {
    readReauthToken: jest.fn().mockReturnValue('reauth'),
    setOAuthStateCookie: jest.fn(),
  };

  const reauthService = {
    assertRecentAuth: jest.fn().mockResolvedValue(undefined),
  };

  const stateService = {
    createPkcePair: jest.fn().mockReturnValue({
      codeVerifier: 'verifier',
      codeChallenge: 'challenge',
    }),
    createNonce: jest.fn().mockReturnValue('nonce'),
    issueState: jest.fn().mockResolvedValue({
      stateToken: 'state',
      privateCookieToken: 'private',
      stateId: 'id',
    }),
  };

  const redirectService = {
    parseAppTarget: jest.fn().mockReturnValue('client'),
    resolveSuccessRedirect: jest.fn().mockReturnValue('http://localhost:3001/auth/callback'),
    resolveFailureRedirect: jest.fn().mockReturnValue('http://localhost:3001/auth/error'),
  };

  const googleProvider = {
    buildAuthorizationUrl: jest.fn().mockReturnValue('https://google.example/link'),
  };

  const facebookProvider = {
    buildAuthorizationUrl: jest.fn().mockReturnValue('https://facebook.example/link'),
  };

  const service = new OAuthAccountService(
    prisma as never,
    cookieService as unknown as CookieService,
    reauthService as unknown as ReauthService,
    stateService as unknown as OAuthStateService,
    redirectService as unknown as OAuthRedirectService,
    googleProvider as unknown as GoogleOAuthProvider,
    facebookProvider as unknown as FacebookOAuthProvider,
  );

  const request = { cookies: { lms_reauth: 'reauth' } } as never;
  const response = { cookie: jest.fn() } as never;

  beforeEach(() => {
    jest.clearAllMocks();
    reauthService.assertRecentAuth.mockResolvedValue(undefined);
    cookieService.readReauthToken.mockReturnValue('reauth');
  });

  it('requires recent authentication before linking', async () => {
    reauthService.assertRecentAuth.mockRejectedValue(
      new UnauthorizedException({ code: 'REAUTH_REQUIRED' }),
    );

    await expect(
      service.beginLink('u1', 'google', 'client', request, response),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'REAUTH_REQUIRED' }),
    });
  });

  it('issues link-intent OAuth state bound to the authenticated user', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);

    const result = await service.beginLink(
      'u1',
      'google',
      'client',
      request,
      response,
    );

    expect(stateService.issueState).toHaveBeenCalledWith(
      expect.objectContaining({
        intent: 'link',
        linkUserId: 'u1',
        provider: OAuthProvider.GOOGLE,
      }),
    );
    expect(result.authorizationUrl).toContain('https://google.example/link');
  });

  it('rejects linking an identity already owned by another user', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: UserAccountStatus.ACTIVE,
    });
    prisma.oAuthAccount.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        userId: 'other',
        provider: OAuthProvider.GOOGLE,
        providerAccountId: 'g-1',
      });

    await expect(
      service.linkIdentityToUser('u1', {
        provider: OAuthProvider.GOOGLE,
        providerAccountId: 'g-1',
        email: 'x@example.com',
        emailVerified: true,
        name: 'X',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OAUTH_IDENTITY_IN_USE' }),
    });
  });

  it('handles unique constraint races when linking', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: UserAccountStatus.ACTIVE,
    });
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);
    prisma.oAuthAccount.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.linkIdentityToUser('u1', {
        provider: OAuthProvider.FACEBOOK,
        providerAccountId: 'fb-1',
        email: null,
        emailVerified: false,
        name: null,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects unlinking the last authentication method', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: UserAccountStatus.ACTIVE,
      passwordHash: null,
      role: UserRole.STUDENT,
      oauthAccounts: [
        {
          id: 'oa1',
          provider: OAuthProvider.GOOGLE,
        },
      ],
    });

    await expect(service.unlink('u1', 'google', request)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'LAST_AUTH_METHOD' }),
    });
  });

  it('allows unlinking when a password remains', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: UserAccountStatus.ACTIVE,
      passwordHash: 'hash',
      oauthAccounts: [
        {
          id: 'oa1',
          provider: OAuthProvider.GOOGLE,
        },
      ],
    });
    prisma.oAuthAccount.delete.mockResolvedValue({});

    const result = await service.unlink('u1', 'google', request);
    expect(result.message).toContain('unlinked');
    expect(prisma.oAuthAccount.delete).toHaveBeenCalledWith({
      where: { id: 'oa1' },
    });
  });

  it('does not change role when linking', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: UserAccountStatus.ACTIVE,
      role: UserRole.INSTRUCTOR,
    });
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);
    prisma.oAuthAccount.create.mockResolvedValue({
      id: 'oa-new',
      userId: 'u1',
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'g-new',
    });

    await service.linkIdentityToUser('u1', {
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'g-new',
      email: 't@example.com',
      emailVerified: true,
      name: 'T',
    });

    expect(prisma.oAuthAccount.create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        provider: OAuthProvider.GOOGLE,
        providerAccountId: 'g-new',
      },
    });
    expect(prisma.user.findUnique).toHaveBeenCalled();
  });

  it('rejects unknown providers', async () => {
    await expect(
      service.beginLink('u1', 'twitter', 'client', request, response),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
