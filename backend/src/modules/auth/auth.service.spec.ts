import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserAccountStatus, UserRole } from '@prisma/client';
import { AuthService } from './auth.service';
import { CookieService } from './services/cookie.service';
import { PasswordService } from './services/password.service';
import { ReauthService } from './services/reauth.service';
import { SessionService } from './services/session.service';
import { TokenService } from './services/token.service';

describe('AuthService', () => {
  const prisma = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  const passwordService = {
    hash: jest.fn(),
    verify: jest.fn(),
  };

  const tokenService = {
    signAccessToken: jest.fn(),
  };

  const sessionService = {
    createSession: jest.fn(),
    rotateSession: jest.fn(),
    revokeByRawToken: jest.fn(),
    revokeAllForUser: jest.fn(),
  };

  const cookieService = {
    setAuthCookies: jest.fn(),
    clearAuthCookies: jest.fn(),
    setReauthCookie: jest.fn(),
    clearReauthCookie: jest.fn(),
  };

  const reauthService = {
    issueToken: jest.fn().mockResolvedValue('reauth-token'),
    ttlMs: jest.fn().mockReturnValue(900_000),
  };

  const response = {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
  } as never;

  const service = new AuthService(
    prisma as never,
    passwordService as unknown as PasswordService,
    tokenService as unknown as TokenService,
    sessionService as unknown as SessionService,
    cookieService as unknown as CookieService,
    reauthService as unknown as ReauthService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registers a student and ignores client role fields via DTO boundary', async () => {
    passwordService.hash.mockResolvedValue('hashed');
    prisma.user.create.mockResolvedValue({
      id: 'u1',
      name: 'Sofia Nguyen',
      email: 'sofia@example.com',
      role: UserRole.STUDENT,
      status: UserAccountStatus.ACTIVE,
      emailVerifiedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      passwordHash: 'hashed',
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const user = await service.register({
      name: 'Sofia Nguyen',
      email: 'Sofia@Example.com',
      password: 'Str0ng-Pass!',
    });

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'sofia@example.com',
        role: UserRole.STUDENT,
        status: UserAccountStatus.ACTIVE,
        passwordHash: 'hashed',
      }),
    });
    expect(user.role).toBe(UserRole.STUDENT);
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicate email registration', async () => {
    passwordService.hash.mockResolvedValue('hashed');
    prisma.user.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.register({
        name: 'Sofia Nguyen',
        email: 'sofia@example.com',
        password: 'Str0ng-Pass!',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in with valid credentials', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      name: 'Sofia',
      email: 'sofia@example.com',
      role: UserRole.STUDENT,
      status: UserAccountStatus.ACTIVE,
      passwordHash: 'hashed',
      emailVerifiedAt: null,
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    passwordService.verify.mockResolvedValue(true);
    tokenService.signAccessToken.mockResolvedValue('access');
    sessionService.createSession.mockResolvedValue({
      rawRefreshToken: 'refresh',
      session: { id: 's1' },
    });

    const result = await service.login(
      { email: 'sofia@example.com', password: 'Str0ng-Pass!' },
      response,
    );

    expect(result.user.email).toBe('sofia@example.com');
    expect(cookieService.setAuthCookies).toHaveBeenCalled();
  });

  it('returns generic invalid credentials for unknown users', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({ email: 'missing@example.com', password: 'x' }, response),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'INVALID_CREDENTIALS' }),
    });
  });

  it('rejects suspended account login', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'sofia@example.com',
      passwordHash: 'hashed',
      status: UserAccountStatus.SUSPENDED,
      role: UserRole.STUDENT,
    });
    passwordService.verify.mockResolvedValue(true);

    await expect(
      service.login({ email: 'sofia@example.com', password: 'Str0ng-Pass!' }, response),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rotates refresh tokens', async () => {
    sessionService.rotateSession.mockResolvedValue({
      rawRefreshToken: 'next-refresh',
      session: { id: 's2' },
      user: {
        id: 'u1',
        name: 'Sofia',
        email: 'sofia@example.com',
        role: UserRole.STUDENT,
        status: UserAccountStatus.ACTIVE,
        emailVerifiedAt: null,
        tokenVersion: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        passwordHash: 'hashed',
      },
    });
    tokenService.signAccessToken.mockResolvedValue('access-2');

    const result = await service.refresh('old-refresh', response);
    expect(result.user.id).toBe('u1');
    expect(cookieService.setAuthCookies).toHaveBeenCalledWith(
      response,
      'access-2',
      'next-refresh',
    );
  });

  it('logs out current and all sessions', async () => {
    await service.logout('refresh', response);
    expect(sessionService.revokeByRawToken).toHaveBeenCalledWith('refresh');
    expect(cookieService.clearAuthCookies).toHaveBeenCalledWith(response);
    expect(cookieService.clearReauthCookie).toHaveBeenCalledWith(response);

    await service.logoutAll('u1', response);
    expect(sessionService.revokeAllForUser).toHaveBeenCalledWith('u1');
    expect(cookieService.clearReauthCookie).toHaveBeenCalledWith(response);
  });

  it('sets a reauth cookie after successful password reauthentication', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: UserAccountStatus.ACTIVE,
      passwordHash: 'hashed',
    });
    passwordService.verify.mockResolvedValue(true);

    await service.reauthenticate('u1', 'Str0ng-Pass!', response);

    expect(reauthService.issueToken).toHaveBeenCalledWith('u1');
    expect(cookieService.setReauthCookie).toHaveBeenCalledWith(
      response,
      'reauth-token',
      900_000,
    );
  });
});
