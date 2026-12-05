import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthRedirectService } from './oauth-redirect.service';

describe('OAuthRedirectService', () => {
  const configService = {
    getOrThrow: jest.fn((key: string) => {
      const values: Record<string, unknown> = {
        oauthSuccessRedirectAdmin: 'http://localhost:3000/auth/callback',
        oauthSuccessRedirectClient: 'http://localhost:3001/auth/callback',
        oauthFailureRedirectAdmin: 'http://localhost:3000/auth/error',
        oauthFailureRedirectClient: 'http://localhost:3001/auth/error',
        oauthRedirectAllowlist: [
          'http://localhost:3000/auth/callback',
          'http://localhost:3001/auth/callback',
          'http://localhost:3000/auth/error',
          'http://localhost:3001/auth/error',
        ],
      };
      return values[key];
    }),
  } as unknown as ConfigService;

  const service = new OAuthRedirectService(configService);

  it('parses app targets', () => {
    expect(service.parseAppTarget(undefined)).toBe('client');
    expect(service.parseAppTarget('admin')).toBe('admin');
    expect(() => service.parseAppTarget('evil')).toThrow(BadRequestException);
  });

  it('rejects unsafe redirect destinations', () => {
    expect(() =>
      service.assertAllowlisted('https://evil.example/steal'),
    ).toThrow(BadRequestException);
  });

  it('builds a generic failure redirect without secrets', () => {
    const url = service.buildFailureRedirect('client');
    expect(url).toContain('http://localhost:3001/auth/error');
    expect(url).toContain('error=oauth_failed');
    expect(url).not.toContain('token');
  });
});
