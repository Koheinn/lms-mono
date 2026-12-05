import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const guard = new RolesGuard(reflector);

  function contextWithUser(role?: UserRole) {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: role
            ? {
                id: 'user-1',
                role,
              }
            : undefined,
        }),
      }),
    } as never;
  }

  it('allows when no roles metadata is set', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    expect(guard.canActivate(contextWithUser(UserRole.STUDENT))).toBe(true);
  });

  it('allows admin for admin-only routes', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([UserRole.ADMIN]);
    expect(guard.canActivate(contextWithUser(UserRole.ADMIN))).toBe(true);
  });

  it('rejects student for admin-only routes', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([UserRole.ADMIN]);
    expect(() => guard.canActivate(contextWithUser(UserRole.STUDENT))).toThrow(
      ForbiddenException,
    );
  });
});
