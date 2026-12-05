import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserAccountStatus, UserRole } from '@prisma/client';
import { SessionService } from './session.service';
import { TokenService } from './token.service';

describe('SessionService', () => {
  const user = {
    id: 'u1',
    name: 'Sofia',
    email: 'sofia@example.com',
    role: UserRole.STUDENT,
    status: UserAccountStatus.ACTIVE,
    passwordHash: 'hash',
    emailVerifiedAt: null,
    tokenVersion: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function buildService(txImpl: {
    findUnique: jest.Mock;
    create: jest.Mock;
    updateMany: jest.Mock;
    update: jest.Mock;
  }) {
    const prisma = {
      refreshSession: {
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          refreshSession: txImpl,
        }),
      ),
    };

    const tokenService = {
      createOpaqueRefreshToken: jest.fn().mockReturnValue('raw-refresh'),
      hashRefreshToken: jest.fn((value: string) => `hash:${value}`),
      createFamilyId: jest.fn().mockReturnValue('family-1'),
    } as unknown as TokenService;

    const configService = {
      getOrThrow: jest.fn().mockReturnValue('30d'),
    } as unknown as ConfigService;

    return {
      service: new SessionService(prisma as never, tokenService, configService),
      prisma,
      tokenService,
      txImpl,
    };
  }

  it('detects refresh token reuse and revokes the family', async () => {
    const txImpl = {
      findUnique: jest.fn().mockResolvedValue({
        id: 's1',
        userId: 'u1',
        familyId: 'family-1',
        revokedAt: new Date(),
        replacedBySessionId: 's2',
        expiresAt: new Date(Date.now() + 60_000),
        user,
      }),
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      update: jest.fn(),
    };

    const { service } = buildService(txImpl);

    await expect(service.rotateSession('old-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(txImpl.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ familyId: 'family-1' }),
      }),
    );
  });

  it('rejects expired refresh tokens', async () => {
    const txImpl = {
      findUnique: jest.fn().mockResolvedValue({
        id: 's1',
        userId: 'u1',
        familyId: 'family-1',
        revokedAt: null,
        replacedBySessionId: null,
        expiresAt: new Date(Date.now() - 1000),
        user,
      }),
      create: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    };

    const { service } = buildService(txImpl);
    await expect(service.rotateSession('expired')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rotates an active refresh token', async () => {
    const txImpl = {
      findUnique: jest.fn().mockResolvedValue({
        id: 's1',
        userId: 'u1',
        familyId: 'family-1',
        revokedAt: null,
        replacedBySessionId: null,
        expiresAt: new Date(Date.now() + 60_000),
        user,
      }),
      create: jest.fn().mockResolvedValue({
        id: 's2',
        userId: 'u1',
        familyId: 'family-1',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn(),
    };

    const { service } = buildService(txImpl);
    const result = await service.rotateSession('current');
    expect(result.rawRefreshToken).toBe('raw-refresh');
    expect(result.session.id).toBe('s2');
    expect(txImpl.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ replacedBySessionId: 's2' }),
      }),
    );
  });

  it('lists active sessions and marks the current cookie session', async () => {
    const prisma = {
      refreshSession: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 's-current',
            refreshTokenHash: 'hash:current',
            createdAt: new Date('2026-01-02T00:00:00.000Z'),
            expiresAt: new Date('2026-02-02T00:00:00.000Z'),
          },
          {
            id: 's-other',
            refreshTokenHash: 'hash:other',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            expiresAt: new Date('2026-02-01T00:00:00.000Z'),
          },
        ]),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    const tokenService = {
      hashRefreshToken: jest.fn((value: string) => `hash:${value}`),
      createOpaqueRefreshToken: jest.fn(),
      createFamilyId: jest.fn(),
    } as unknown as TokenService;
    const configService = {
      getOrThrow: jest.fn().mockReturnValue('30d'),
    } as unknown as ConfigService;
    const service = new SessionService(prisma as never, tokenService, configService);

    const sessions = await service.listActiveSessions('u1', 'current');
    expect(sessions[0]?.current).toBe(true);
    expect(sessions[1]?.current).toBe(false);
    expect(sessions[0]).not.toHaveProperty('refreshTokenHash');
  });

  it('refuses to revoke another user session', async () => {
    const prisma = {
      refreshSession: {
        findUnique: jest.fn().mockResolvedValue({
          id: 's-other-user',
          userId: 'u2',
          revokedAt: null,
        }),
        update: jest.fn(),
        findMany: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    const tokenService = {
      hashRefreshToken: jest.fn(),
      createOpaqueRefreshToken: jest.fn(),
      createFamilyId: jest.fn(),
    } as unknown as TokenService;
    const configService = {
      getOrThrow: jest.fn().mockReturnValue('30d'),
    } as unknown as ConfigService;
    const service = new SessionService(prisma as never, tokenService, configService);

    await expect(
      service.revokeOwnedSession('u1', 's-other-user'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.refreshSession.update).not.toHaveBeenCalled();
  });

  it('revokes other sessions while keeping the current one', async () => {
    const prisma = {
      refreshSession: {
        findUnique: jest.fn().mockResolvedValue({
          id: 's-current',
          userId: 'u1',
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
        findMany: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    const tokenService = {
      hashRefreshToken: jest.fn((value: string) => `hash:${value}`),
      createOpaqueRefreshToken: jest.fn(),
      createFamilyId: jest.fn(),
    } as unknown as TokenService;
    const configService = {
      getOrThrow: jest.fn().mockReturnValue('30d'),
    } as unknown as ConfigService;
    const service = new SessionService(prisma as never, tokenService, configService);

    const result = await service.revokeOtherSessions('u1', 'current');
    expect(result.revokedCount).toBe(2);
    expect(prisma.refreshSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'u1',
          id: { not: 's-current' },
        }),
      }),
    );
  });
});
