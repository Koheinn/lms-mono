import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserAccountStatus, UserRole } from '@prisma/client';
import { EmailService } from '../../email/email.service';
import { AuthService } from '../auth.service';
import { EmailVerificationService } from './email-verification.service';
import { TokenService } from './token.service';

describe('EmailVerificationService', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    emailVerificationToken: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const authService = {
    normalizeEmail: jest.fn((email: string) => email.trim().toLowerCase()),
  };

  const tokenService = {
    createOpaqueActionToken: jest.fn().mockReturnValue('raw-verify-token'),
    hashOpaqueToken: jest.fn((value: string) => `hash:${value}`),
  };

  const emailService = {
    sendEmailVerification: jest.fn(),
  };

  const configService = {
    getOrThrow: jest.fn().mockReturnValue(60),
  };

  const service = new EmailVerificationService(
    prisma as never,
    authService as unknown as AuthService,
    tokenService as unknown as TokenService,
    emailService as unknown as EmailService,
    configService as unknown as ConfigService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) =>
      cb(prisma),
    );
  });

  it('returns the same generic message for unknown emails (enumeration safe)', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.requestByEmail('missing@example.com')).resolves.toEqual({
      message: expect.stringContaining('If an eligible account exists'),
    });
    expect(emailService.sendEmailVerification).not.toHaveBeenCalled();
  });

  it('generates a hashed token and emails eligible unverified users', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'sofia@example.com',
      name: 'Sofia',
      status: UserAccountStatus.ACTIVE,
      emailVerifiedAt: null,
      role: UserRole.STUDENT,
    });

    await service.requestByEmail('Sofia@Example.com');

    expect(prisma.emailVerificationToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'u1',
        tokenHash: 'hash:raw-verify-token',
      }),
    });
    expect(emailService.sendEmailVerification).toHaveBeenCalledWith({
      to: 'sofia@example.com',
      name: 'Sofia',
      rawToken: 'raw-verify-token',
    });
  });

  it('confirms a valid token and sets emailVerifiedAt', async () => {
    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      tokenHash: 'hash:raw',
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { emailVerifiedAt: null },
    });
    prisma.emailVerificationToken.updateMany.mockResolvedValue({ count: 1 });

    await expect(service.confirm('raw')).resolves.toEqual({
      message: 'Email verified successfully',
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { emailVerifiedAt: expect.any(Date) },
    });
  });

  it('rejects invalid, expired, and reused tokens', async () => {
    prisma.emailVerificationToken.findUnique.mockResolvedValue(null);
    await expect(service.confirm('missing')).rejects.toBeInstanceOf(BadRequestException);

    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      consumedAt: null,
      expiresAt: new Date(Date.now() - 1000),
      user: { emailVerifiedAt: null },
    });
    await expect(service.confirm('expired')).rejects.toBeInstanceOf(BadRequestException);

    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { emailVerifiedAt: null },
    });
    prisma.emailVerificationToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.confirm('raced')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns a safe message for already verified accounts', async () => {
    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { emailVerifiedAt: new Date() },
    });

    await expect(service.confirm('raw')).resolves.toEqual({
      message: 'Email is already verified',
    });
  });

  it('resend invalidates previous outstanding tokens', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'sofia@example.com',
      name: 'Sofia',
      status: UserAccountStatus.ACTIVE,
      emailVerifiedAt: null,
    });

    await service.resendForUser('u1');

    expect(prisma.emailVerificationToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', consumedAt: null },
      data: { consumedAt: expect.any(Date) },
    });
    expect(emailService.sendEmailVerification).toHaveBeenCalled();
  });

  it('handles concurrent confirmation with atomic updateMany', async () => {
    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { emailVerifiedAt: null },
    });

    let calls = 0;
    prisma.emailVerificationToken.updateMany.mockImplementation(async () => {
      calls += 1;
      return { count: calls === 1 ? 1 : 0 };
    });

    const results = await Promise.allSettled([
      service.confirm('raw'),
      service.confirm('raw'),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });
});
