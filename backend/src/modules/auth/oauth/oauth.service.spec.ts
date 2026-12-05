import { UnauthorizedException } from '@nestjs/common';
import { OAuthProvider, UserAccountStatus, UserRole } from '@prisma/client';
import { AuthService } from '../auth.service';
import { CookieService } from '../services/cookie.service';
import { OAuthAccountService } from './oauth-account.service';
import { OAuthRedirectService } from './oauth-redirect.service';
import { OAuthService } from './oauth.service';
import { OAuthStateService } from './oauth-state.service';
import { FacebookOAuthProvider } from './providers/facebook-oauth.provider';
import { GoogleOAuthProvider } from './providers/google-oauth.provider';

describe('OAuthService', () => {
  const prisma = {
    oAuthAccount: {
      findUnique: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const authService = {
    normalizeEmail: jest.fn((email: string) => email.trim().toLowerCase()),
    establishSession: jest.fn(),
  };

  const cookieService = {
    setOAuthStateCookie: jest.fn(),
    clearOAuthStateCookie: jest.fn(),
    readOAuthState: jest.fn(),
  };

  const stateService = {
    createPkcePair: jest.fn().mockReturnValue({
      codeVerifier: 'verifier',
      codeChallenge: 'challenge',
    }),
    createNonce: jest.fn().mockReturnValue('nonce'),
    issueState: jest.fn(),
    consumeState: jest.fn(),
  };

  const redirectService = {
    parseAppTarget: jest.fn().mockReturnValue('client'),
    resolveSuccessRedirect: jest
      .fn()
      .mockReturnValue('http://localhost:3001/auth/callback'),
    resolveFailureRedirect: jest
      .fn()
      .mockReturnValue('http://localhost:3001/auth/error'),
    buildFailureRedirect: jest
      .fn()
      .mockReturnValue('http://localhost:3001/auth/error?error=oauth_failed'),
  };

  const googleProvider = {
    buildAuthorizationUrl: jest.fn().mockReturnValue('https://google.example/auth'),
    exchangeAndVerify: jest.fn(),
  };

  const facebookProvider = {
    buildAuthorizationUrl: jest.fn().mockReturnValue('https://facebook.example/auth'),
    exchangeAndVerify: jest.fn(),
  };

  const oauthAccountService = {
    linkIdentityToUser: jest.fn(),
  };

  const response = {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
    redirect: jest.fn(),
  } as never;

  const request = {
    cookies: { lms_oauth_state: 'state-id' },
  } as never;

  const service = new OAuthService(
    prisma as never,
    authService as unknown as AuthService,
    cookieService as unknown as CookieService,
    stateService as unknown as OAuthStateService,
    redirectService as unknown as OAuthRedirectService,
    googleProvider as unknown as GoogleOAuthProvider,
    facebookProvider as unknown as FacebookOAuthProvider,
    oauthAccountService as unknown as OAuthAccountService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) =>
      cb(prisma),
    );
  });

  it('starts Google OAuth with state cookie binding', async () => {
    stateService.issueState.mockResolvedValue({
      stateToken: 'signed-state',
      privateCookieToken: 'private-cookie',
      stateId: 'state-id',
    });

    const result = await service.beginGoogle('client', response);
    expect(result.authorizationUrl).toContain('https://google.example/auth');
    expect(cookieService.setOAuthStateCookie).toHaveBeenCalledWith(
      response,
      'private-cookie',
      expect.any(Number),
    );
    expect(googleProvider.buildAuthorizationUrl).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'signed-state', nonce: 'nonce' }),
    );
    expect(stateService.issueState).toHaveBeenCalledWith(
      expect.objectContaining({ intent: 'login' }),
    );
  });

  it('starts Facebook OAuth', async () => {
    stateService.issueState.mockResolvedValue({
      stateToken: 'signed-state',
      privateCookieToken: 'private-cookie',
      stateId: 'state-id',
    });

    const result = await service.beginFacebook('client', response);
    expect(result.authorizationUrl).toContain('https://facebook.example/auth');
    expect(facebookProvider.buildAuthorizationUrl).toHaveBeenCalled();
  });

  it('logs in an existing OAuth identity and preserves role', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue({
      user: {
        id: 'u1',
        role: UserRole.INSTRUCTOR,
        status: UserAccountStatus.ACTIVE,
        email: 'teacher@example.com',
      },
    });

    const user = await service.resolveUserFromProviderIdentity({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'g-1',
      email: 'teacher@example.com',
      emailVerified: true,
      name: 'Teacher',
    });

    expect(user.role).toBe(UserRole.INSTRUCTOR);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('registers a new verified Google identity as STUDENT with emailVerifiedAt set', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'u2',
      role: UserRole.STUDENT,
      status: UserAccountStatus.ACTIVE,
      email: 'new@example.com',
    });

    const user = await service.resolveUserFromProviderIdentity({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'g-2',
      email: 'New@Example.com',
      emailVerified: true,
      name: 'New User',
    });

    expect(user.role).toBe(UserRole.STUDENT);
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'new@example.com',
        role: UserRole.STUDENT,
        emailVerifiedAt: expect.any(Date),
        oauthAccounts: {
          create: {
            provider: OAuthProvider.GOOGLE,
            providerAccountId: 'g-2',
          },
        },
      }),
    });
  });

  it('creates Facebook users with email stored but not LMS-verified', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'u-fb-new',
      role: UserRole.STUDENT,
      status: UserAccountStatus.ACTIVE,
      email: 'fb@example.com',
      emailVerifiedAt: null,
    });

    await service.resolveUserFromProviderIdentity({
      provider: OAuthProvider.FACEBOOK,
      providerAccountId: 'fb-new',
      email: 'fb@example.com',
      emailVerified: false,
      name: 'Fb User',
    });

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'fb@example.com',
        emailVerifiedAt: null,
        role: UserRole.STUDENT,
      }),
    });
  });

  it('rejects missing email for new OAuth identities', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);

    await expect(
      service.resolveUserFromProviderIdentity({
        provider: OAuthProvider.GOOGLE,
        providerAccountId: 'g-3',
        email: null,
        emailVerified: false,
        name: 'No Email',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects suspended existing OAuth users', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue({
      user: {
        id: 'u1',
        role: UserRole.STUDENT,
        status: UserAccountStatus.SUSPENDED,
      },
    });

    await expect(
      service.resolveUserFromProviderIdentity({
        provider: OAuthProvider.FACEBOOK,
        providerAccountId: 'fb-1',
        email: 'x@example.com',
        emailVerified: true,
        name: 'X',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACCOUNT_SUSPENDED' }),
    });
  });

  it('does not auto-link when verified email already exists', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue({
      id: 'existing',
      email: 'taken@example.com',
    });

    await expect(
      service.resolveUserFromProviderIdentity({
        provider: OAuthProvider.GOOGLE,
        providerAccountId: 'g-5',
        email: 'taken@example.com',
        emailVerified: true,
        name: 'Taken',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OAUTH_ACCOUNT_LINK_REQUIRED' }),
    });
  });

  it('handles unique-constraint races by reloading the OAuth identity', async () => {
    prisma.oAuthAccount.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        user: {
          id: 'u-race',
          role: UserRole.STUDENT,
          status: UserAccountStatus.ACTIVE,
        },
      });
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockRejectedValue({ code: 'P2002' });

    const user = await service.resolveUserFromProviderIdentity({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'g-race',
      email: 'race@example.com',
      emailVerified: true,
      name: 'Race',
    });

    expect(user.id).toBe('u-race');
  });

  it('completes Google callback with session cookies via AuthService', async () => {
    cookieService.readOAuthState.mockReturnValue('private-cookie');
    stateService.consumeState.mockResolvedValue({
      typ: 'oauth_private',
      jti: 'state-id',
      provider: OAuthProvider.GOOGLE,
      codeVerifier: 'verifier',
      nonce: 'nonce',
      app: 'client',
      intent: 'login',
    });
    googleProvider.exchangeAndVerify.mockResolvedValue({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'g-9',
      email: 'oauth@example.com',
      emailVerified: true,
      name: 'OAuth User',
    });
    prisma.oAuthAccount.findUnique.mockResolvedValue({
      user: {
        id: 'u9',
        role: UserRole.STUDENT,
        status: UserAccountStatus.ACTIVE,
      },
    });

    const redirect = await service.handleGoogleCallback(
      { code: 'auth-code', state: 'signed-state' },
      request,
      response,
    );

    expect(authService.establishSession).toHaveBeenCalled();
    expect(redirect).toBe('http://localhost:3001/auth/callback');
  });

  it('completes Facebook callback using mocked provider exchange', async () => {
    cookieService.readOAuthState.mockReturnValue('private-cookie');
    stateService.consumeState.mockResolvedValue({
      typ: 'oauth_private',
      jti: 'state-id',
      provider: OAuthProvider.FACEBOOK,
      codeVerifier: 'verifier',
      nonce: 'nonce',
      app: 'client',
      intent: 'login',
    });
    facebookProvider.exchangeAndVerify.mockResolvedValue({
      provider: OAuthProvider.FACEBOOK,
      providerAccountId: 'fb-9',
      email: 'fb@example.com',
      emailVerified: true,
      name: 'FB User',
    });
    prisma.oAuthAccount.findUnique.mockResolvedValue({
      user: {
        id: 'u-fb',
        role: UserRole.STUDENT,
        status: UserAccountStatus.ACTIVE,
      },
    });

    const redirect = await service.handleFacebookCallback(
      { code: 'auth-code', state: 'signed-state' },
      request,
      response,
    );

    expect(authService.establishSession).toHaveBeenCalled();
    expect(redirect).toBe('http://localhost:3001/auth/callback');
  });

  it('links via callback when state intent is link without establishing a new login session', async () => {
    cookieService.readOAuthState.mockReturnValue('private-cookie');
    stateService.consumeState.mockResolvedValue({
      typ: 'oauth_private',
      jti: 'state-id',
      provider: OAuthProvider.GOOGLE,
      codeVerifier: 'verifier',
      nonce: 'nonce',
      app: 'client',
      intent: 'link',
      linkUserId: 'u-link',
    });
    googleProvider.exchangeAndVerify.mockResolvedValue({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'g-link',
      email: 'link@example.com',
      emailVerified: true,
      name: 'Linker',
    });
    oauthAccountService.linkIdentityToUser.mockResolvedValue(undefined);

    const redirect = await service.handleGoogleCallback(
      { code: 'auth-code', state: 'signed-state' },
      request,
      response,
    );

    expect(oauthAccountService.linkIdentityToUser).toHaveBeenCalledWith(
      'u-link',
      expect.objectContaining({ providerAccountId: 'g-link' }),
    );
    expect(authService.establishSession).not.toHaveBeenCalled();
    expect(redirect).toContain('oauth=linked');
    expect(redirect).toContain('provider=google');
  });

  it('does not treat a login-intent callback as account linking', async () => {
    cookieService.readOAuthState.mockReturnValue('private-cookie');
    stateService.consumeState.mockResolvedValue({
      typ: 'oauth_private',
      jti: 'state-id',
      provider: OAuthProvider.GOOGLE,
      codeVerifier: 'verifier',
      nonce: 'nonce',
      app: 'client',
      intent: 'login',
    });
    googleProvider.exchangeAndVerify.mockResolvedValue({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'g-login',
      email: 'login@example.com',
      emailVerified: true,
      name: 'Login',
    });
    prisma.oAuthAccount.findUnique.mockResolvedValue({
      user: {
        id: 'u-login',
        role: UserRole.STUDENT,
        status: UserAccountStatus.ACTIVE,
      },
    });

    await service.handleGoogleCallback(
      { code: 'auth-code', state: 'signed-state' },
      request,
      response,
    );

    expect(oauthAccountService.linkIdentityToUser).not.toHaveBeenCalled();
    expect(authService.establishSession).toHaveBeenCalled();
  });

  it('rejects invalid callback and reused/mismatched state via failure redirect', async () => {
    cookieService.readOAuthState.mockReturnValue('private-cookie');
    stateService.consumeState.mockRejectedValue(
      new UnauthorizedException({ code: 'INVALID_OAUTH_STATE' }),
    );

    const redirect = await service.handleGoogleCallback(
      { code: 'auth-code', state: 'bad' },
      request,
      response,
    );

    expect(redirect).toContain('oauth_failed');
    expect(authService.establishSession).not.toHaveBeenCalled();
  });

  it('rejects provider identity mismatch on callback', async () => {
    cookieService.readOAuthState.mockReturnValue('private-cookie');
    stateService.consumeState.mockResolvedValue({
      typ: 'oauth_private',
      jti: 'state-id',
      provider: OAuthProvider.GOOGLE,
      codeVerifier: 'verifier',
      nonce: 'nonce',
      app: 'client',
      intent: 'login',
    });
    googleProvider.exchangeAndVerify.mockResolvedValue({
      provider: OAuthProvider.FACEBOOK,
      providerAccountId: 'wrong',
      email: 'x@example.com',
      emailVerified: true,
      name: 'X',
    });

    const redirect = await service.handleGoogleCallback(
      { code: 'auth-code', state: 'signed-state' },
      request,
      response,
    );

    expect(redirect).toContain('oauth_failed');
    expect(authService.establishSession).not.toHaveBeenCalled();
  });
});
