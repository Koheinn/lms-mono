import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserAccountStatus, UserRole } from '@prisma/client';
import { EmailService } from '../../email/email.service';
import { AuthService } from '../auth.service';
import { PasswordRecoveryService } from './password-recovery.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { TokenService } from './token.service';

describe('PasswordRecoveryService', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    passwordResetToken: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    refreshSession: {
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const authService = {
    normalizeEmail: jest.fn((email: string) => email.trim().toLowerCase()),
    establishSession: jest.fn(),
  };

  const passwordService = {
    hash: jest.fn().mockResolvedValue('new-hash'),
    verify: jest.fn(),
  };

  const tokenService = {
    createOpaqueActionToken: jest.fn().mockReturnValue('raw-reset'),
    hashOpaqueToken: jest.fn((value: string) => `hash:${value}`),
  };

  const sessionService = {};
  const emailService = { sendPasswordReset: jest.fn() };
  const configService = { getOrThrow: jest.fn().mockReturnValue(30) };
  const response = { cookie: jest.fn() } as never;

  const service = new PasswordRecoveryService(
    prisma as never,
    authService as unknown as AuthService,
    passwordService as unknown as PasswordService,
    tokenService as unknown as TokenService,
    sessionService as unknown as SessionService,
    emailService as unknown as EmailService,
    configService as unknown as ConfigService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) =>
      cb(prisma),
    );
  });

  it('returns identical responses for existing and unknown emails', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    const missing = await service.forgotPassword('missing@example.com');

    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'sofia@example.com',
      name: 'Sofia',
      status: UserAccountStatus.ACTIVE,
      passwordHash: 'hash',
    });
    const existing = await service.forgotPassword('sofia@example.com');

    expect(missing).toEqual(existing);
    expect(emailService.sendPasswordReset).toHaveBeenCalledTimes(1);
  });

  it('does not email OAuth-only accounts but keeps the same public response', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'oauth@example.com',
      name: 'OAuth',
      status: UserAccountStatus.ACTIVE,
      passwordHash: null,
    });

    const result = await service.forgotPassword('oauth@example.com');
    expect(result.message).toContain('If an eligible account exists');
    expect(emailService.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('resets password, revokes sessions, and bumps tokenVersion', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { status: UserAccountStatus.ACTIVE },
    });
    prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.update.mockResolvedValue({
      id: 'u1',
      tokenVersion: 1,
      role: UserRole.STUDENT,
      status: UserAccountStatus.ACTIVE,
    });

    await expect(
      service.resetPassword({ token: 'raw-reset', newPassword: 'N3w-Str0ng!' }),
    ).resolves.toEqual({ message: 'Password has been reset successfully' });

    expect(passwordService.hash).toHaveBeenCalledWith('N3w-Str0ng!');
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: {
        passwordHash: 'new-hash',
        tokenVersion: { increment: 1 },
      },
    });
    expect(prisma.refreshSession.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('rejects invalid, expired, and reused reset tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValue(null);
    await expect(
      service.resetPassword({ token: 'bad', newPassword: 'N3w-Str0ng!' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      consumedAt: null,
      expiresAt: new Date(Date.now() - 1),
      user: { status: UserAccountStatus.ACTIVE },
    });
    await expect(
      service.resetPassword({ token: 'expired', newPassword: 'N3w-Str0ng!' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { status: UserAccountStatus.ACTIVE },
    });
    prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.resetPassword({ token: 'race', newPassword: 'N3w-Str0ng!' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('handles concurrent reset consumption safely', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { status: UserAccountStatus.ACTIVE },
    });

    let calls = 0;
    prisma.passwordResetToken.updateMany.mockImplementation(async () => {
      calls += 1;
      return { count: calls === 1 ? 1 : 0 };
    });
    prisma.user.update.mockResolvedValue({ id: 'u1' });

    const results = await Promise.allSettled([
      service.resetPassword({ token: 'raw', newPassword: 'N3w-Str0ng!' }),
      service.resetPassword({ token: 'raw', newPassword: 'N3w-Str0ng!' }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('changes password when current password is correct and re-issues session', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      passwordHash: 'old-hash',
      status: UserAccountStatus.ACTIVE,
      role: UserRole.STUDENT,
      tokenVersion: 0,
    });
    passwordService.verify.mockResolvedValue(true);
    prisma.user.update.mockResolvedValue({
      id: 'u1',
      passwordHash: 'new-hash',
      status: UserAccountStatus.ACTIVE,
      role: UserRole.STUDENT,
      tokenVersion: 1,
    });

    await service.changePassword('u1', 'Old-Pass1', 'N3w-Str0ng!', response);

    expect(authService.establishSession).toHaveBeenCalled();
    expect(prisma.refreshSession.updateMany).toHaveBeenCalled();
  });

  it('rejects incorrect current password, reuse, and OAuth-only users', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      passwordHash: 'old-hash',
      status: UserAccountStatus.ACTIVE,
    });
    passwordService.verify.mockResolvedValue(false);
    await expect(
      service.changePassword('u1', 'wrong', 'N3w-Str0ng!', response),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    passwordService.verify.mockResolvedValue(true);
    await expect(
      service.changePassword('u1', 'Same-Pass1', 'Same-Pass1', response),
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      passwordHash: null,
      status: UserAccountStatus.ACTIVE,
    });
    await expect(
      service.changePassword('u1', 'x', 'N3w-Str0ng!', response),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
