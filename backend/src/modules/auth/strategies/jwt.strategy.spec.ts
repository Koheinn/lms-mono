import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const configService = {
    getOrThrow: jest.fn((key: string) => {
      if (key === 'accessCookieName') return 'lms_access';
      if (key === 'jwtAccessSecret') {
        return 'dev_only_replace_with_long_random_secret_32chars_min';
      }
      throw new Error(`unexpected config key ${key}`);
    }),
  } as unknown as ConfigService;

  const authService = {
    validateUserForAccess: jest.fn(),
  } as unknown as AuthService;

  const strategy = new JwtStrategy(configService, authService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects payloads that are not access tokens', async () => {
    await expect(
      strategy.validate({
        sub: 'u1',
        typ: 'refresh' as never,
        role: 'STUDENT' as never,
        tv: 0,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('loads the current user for a valid access payload', async () => {
    (authService.validateUserForAccess as jest.Mock).mockResolvedValue({
      id: 'u1',
      role: 'STUDENT',
    });

    await expect(
      strategy.validate({
        sub: 'u1',
        typ: 'access',
        role: 'STUDENT' as never,
        tv: 3,
      }),
    ).resolves.toEqual({ id: 'u1', role: 'STUDENT' });
    expect(authService.validateUserForAccess).toHaveBeenCalledWith('u1', 3);
  });
});
