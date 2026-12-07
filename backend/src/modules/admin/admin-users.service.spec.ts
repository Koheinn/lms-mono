import { ConflictException, ForbiddenException } from '@nestjs/common';
import { UserAccountStatus, UserRole } from '@prisma/client';
import { AdminUsersService } from './admin-users.service';
import { toAdminUserDto } from './dto/admin-user.dto';

describe('toAdminUserDto', () => {
  it('never exposes password hashes', () => {
    const dto = toAdminUserDto({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      role: UserRole.STUDENT,
      status: UserAccountStatus.ACTIVE,
      emailVerifiedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      passwordHash: 'argon2id-secret-hash',
    });

    expect(dto.hasPassword).toBe(true);
    expect(dto).not.toHaveProperty('passwordHash');
    expect(dto).not.toHaveProperty('tokenVersion');
    expect(JSON.stringify(dto)).not.toContain('argon2id-secret-hash');
  });
});

describe('AdminUsersService', () => {
  const admin = { id: 'admin-1', role: UserRole.ADMIN, status: UserAccountStatus.ACTIVE };
  const now = new Date('2026-01-01T00:00:00.000Z');
  const userRow = {
    id: 'user-2',
    name: 'Grace',
    email: 'grace@example.com',
    role: UserRole.STUDENT,
    status: UserAccountStatus.ACTIVE,
    emailVerifiedAt: now,
    createdAt: now,
    updatedAt: now,
    passwordHash: 'hashed-password',
  };

  const prisma = {
    user: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      updateMany: jest.fn(),
    },
    refreshSession: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const audit = { record: jest.fn(), recordInTx: jest.fn() };
  const service = new AdminUsersService(prisma as never, audit as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) =>
      fn(prisma),
    );
  });

  it('refuses to suspend the signed-in admin', async () => {
    await expect(service.suspend(admin as never, admin.id)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('suspends another user, bumps tokenVersion, and revokes refresh sessions', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-2', status: UserAccountStatus.ACTIVE });
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    prisma.refreshSession.updateMany.mockResolvedValue({ count: 2 });
    prisma.user.findUniqueOrThrow.mockResolvedValue({
      ...userRow,
      status: UserAccountStatus.SUSPENDED,
    });

    const result = await service.suspend(admin as never, 'user-2');

    expect(result.status).toBe(UserAccountStatus.SUSPENDED);
    expect(result).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(result)).not.toContain('hashed-password');
    expect(prisma.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-2', status: UserAccountStatus.ACTIVE },
        data: expect.objectContaining({
          status: UserAccountStatus.SUSPENDED,
          tokenVersion: { increment: 1 },
        }),
      }),
    );
    expect(prisma.refreshSession.updateMany).toHaveBeenCalled();
    expect(audit.recordInTx).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ action: 'user.suspend' }),
    );
  });

  it('reactivates a suspended user and bumps tokenVersion', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      status: UserAccountStatus.SUSPENDED,
    });
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    prisma.refreshSession.updateMany.mockResolvedValue({ count: 0 });
    prisma.user.findUniqueOrThrow.mockResolvedValue({
      ...userRow,
      status: UserAccountStatus.ACTIVE,
      passwordHash: null,
    });

    const result = await service.reactivate(admin as never, 'user-2');

    expect(result.status).toBe(UserAccountStatus.ACTIVE);
    expect(result.hasPassword).toBe(false);
    expect(prisma.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: UserAccountStatus.ACTIVE,
          tokenVersion: { increment: 1 },
        }),
      }),
    );
  });

  it('conflicts when the user is already suspended', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      status: UserAccountStatus.SUSPENDED,
    });

    await expect(service.suspend(admin as never, 'user-2')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
