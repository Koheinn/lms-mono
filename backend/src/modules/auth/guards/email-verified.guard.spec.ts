import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EmailVerifiedGuard } from './email-verified.guard';

describe('EmailVerifiedGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const guard = new EmailVerifiedGuard(reflector);

  function context(user?: { emailVerifiedAt: Date | null }) {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as never;
  }

  it('allows routes that do not require verified email', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    expect(guard.canActivate(context({ emailVerifiedAt: null }))).toBe(true);
  });

  it('rejects unverified users on protected routes', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(true);
    expect(() => guard.canActivate(context({ emailVerifiedAt: null }))).toThrow(
      ForbiddenException,
    );
  });

  it('allows verified users', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(true);
    expect(
      guard.canActivate(context({ emailVerifiedAt: new Date() })),
    ).toBe(true);
  });
});
