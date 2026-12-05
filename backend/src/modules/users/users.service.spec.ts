import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { OAuthProvider, UserAccountStatus, UserRole } from '@prisma/client';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const service = new UsersService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns profile with linked providers and hasPassword', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      name: 'Sofia',
      email: 'sofia@example.com',
      role: UserRole.STUDENT,
      status: UserAccountStatus.ACTIVE,
      emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      passwordHash: 'hash',
      oauthAccounts: [
        {
          provider: OAuthProvider.GOOGLE,
          createdAt: new Date('2026-02-01T00:00:00.000Z'),
        },
      ],
    });

    const profile = await service.getMe('u1');
    expect(profile.hasPassword).toBe(true);
    expect(profile.linkedProviders).toEqual([
      {
        provider: OAuthProvider.GOOGLE,
        linkedAt: '2026-02-01T00:00:00.000Z',
      },
    ]);
    expect(profile).not.toHaveProperty('passwordHash');
  });

  it('updates name only and ignores privileged fields at the service boundary', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: UserAccountStatus.ACTIVE,
    });
    prisma.user.update.mockResolvedValue({
      id: 'u1',
      name: 'New Name',
      email: 'sofia@example.com',
      role: UserRole.STUDENT,
      status: UserAccountStatus.ACTIVE,
      emailVerifiedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      passwordHash: 'hash',
      oauthAccounts: [],
    });

    const profile = await service.updateMe('u1', {
      name: 'New Name',
      // @ts-expect-error intentional privileged field probe
      role: UserRole.ADMIN,
    });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { name: 'New Name' },
      include: { oauthAccounts: { orderBy: { createdAt: 'asc' } } },
    });
    expect(profile.role).toBe(UserRole.STUDENT);
  });

  it('rejects empty update payloads', async () => {
    await expect(service.updateMe('u1', {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects suspended users', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      status: UserAccountStatus.SUSPENDED,
      oauthAccounts: [],
    });

    await expect(service.getMe('u1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
