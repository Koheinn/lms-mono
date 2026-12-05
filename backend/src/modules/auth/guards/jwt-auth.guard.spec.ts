import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const guard = new JwtAuthGuard(reflector);

  it('allows public routes without a token', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(true);
    expect(
      guard.canActivate({
        getHandler: () => ({}),
        getClass: () => ({}),
      } as never),
    ).toBe(true);
  });

  it('rejects missing or invalid authentication', () => {
    expect(() => guard.handleRequest(null, null as never)).toThrow(
      UnauthorizedException,
    );
  });

  it('returns the validated user for a valid access token path', () => {
    const user = { id: 'u1', role: 'STUDENT' };
    expect(guard.handleRequest(null, user as never)).toEqual(user);
  });
});
