import { ConfigService } from '@nestjs/config';
import { OAuthProvider } from '@prisma/client';
import { FacebookOAuthProvider } from './facebook-oauth.provider';

describe('FacebookOAuthProvider', () => {
  const configService = {
    getOrThrow: jest.fn((key: string) => {
      const map: Record<string, string> = {
        facebookAppId: 'app-id',
        facebookAppSecret: 'app-secret',
        facebookCallbackUrl: 'http://localhost:4000/api/v1/auth/facebook/callback',
      };
      return map[key];
    }),
  } as unknown as ConfigService;

  const provider = new FacebookOAuthProvider(configService);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('never marks Graph email as LMS-verified (no provider email_verified contract)', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/oauth/access_token')) {
        return {
          ok: true,
          json: async () => ({ access_token: 'user-token' }),
        } as Response;
      }
      if (url.includes('debug_token')) {
        return {
          ok: true,
          json: async () => ({
            data: { is_valid: true, app_id: 'app-id', user_id: 'fb-1' },
          }),
        } as Response;
      }
      if (url.includes('/me')) {
        return {
          ok: true,
          json: async () => ({
            id: 'fb-1',
            name: 'Fb User',
            email: 'fb-user@example.com',
          }),
        } as Response;
      }
      throw new Error(`unexpected fetch ${url}`);
    });

    const identity = await provider.exchangeAndVerify({
      code: 'auth-code',
      codeVerifier: 'verifier',
    });

    expect(identity).toEqual({
      provider: OAuthProvider.FACEBOOK,
      providerAccountId: 'fb-1',
      email: 'fb-user@example.com',
      emailVerified: false,
      name: 'Fb User',
    });
  });

  it('returns null email without inventing verification when Graph omits email', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/oauth/access_token')) {
        return {
          ok: true,
          json: async () => ({ access_token: 'user-token' }),
        } as Response;
      }
      if (url.includes('debug_token')) {
        return {
          ok: true,
          json: async () => ({
            data: { is_valid: true, app_id: 'app-id', user_id: 'fb-2' },
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ id: 'fb-2', name: 'No Email' }),
      } as Response;
    });

    const identity = await provider.exchangeAndVerify({
      code: 'auth-code',
      codeVerifier: 'verifier',
    });

    expect(identity.email).toBeNull();
    expect(identity.emailVerified).toBe(false);
  });
});
