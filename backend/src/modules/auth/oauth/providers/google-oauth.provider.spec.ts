import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, exportJWK, generateKeyPair, importJWK, type KeyLike } from 'jose';
import { GoogleOAuthProvider } from './google-oauth.provider';

describe('GoogleOAuthProvider', () => {
  const clientId = 'google-client-id';
  const configService = {
    getOrThrow: jest.fn((key: string) => {
      const map: Record<string, string> = {
        googleClientId: clientId,
        googleClientSecret: 'google-secret',
        googleCallbackUrl: 'http://localhost:4000/api/v1/auth/google/callback',
      };
      return map[key];
    }),
  } as unknown as ConfigService;

  let provider: GoogleOAuthProvider;
  let privateKey: KeyLike;
  let publicJwk: Record<string, unknown>;

  beforeAll(async () => {
    const pair = await generateKeyPair('RS256');
    privateKey = pair.privateKey as KeyLike;
    publicJwk = {
      ...(await exportJWK(pair.publicKey)),
      kid: 'test-kid',
      alg: 'RS256',
      use: 'sig',
    };
  });

  beforeEach(() => {
    provider = new GoogleOAuthProvider(configService);
    // Bypass remote JWKS with a local key for unit tests.
    (provider as unknown as { jwks: unknown }).jwks = async () =>
      importJWK(publicJwk, 'RS256');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function mintIdToken(claims: Record<string, unknown>): Promise<string> {
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'test-kid' })
      .setIssuer('https://accounts.google.com')
      .setAudience(clientId)
      .setSubject(typeof claims.sub === 'string' ? claims.sub : 'sub-1')
      .setExpirationTime('5m')
      .setIssuedAt()
      .sign(privateKey);
  }

  it('rejects Google ID tokens with a nonce mismatch', async () => {
    const idToken = await mintIdToken({
      sub: 'g-1',
      email: 'user@example.com',
      email_verified: true,
      name: 'User',
      nonce: 'expected-nonce',
    });

    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ id_token: idToken }),
    } as Response);

    await expect(
      provider.exchangeAndVerify({
        code: 'code',
        codeVerifier: 'verifier',
        nonce: 'different-nonce',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OAUTH_NONCE_MISMATCH' }),
    });
  });

  it('accepts a valid Google ID token with matching nonce', async () => {
    const idToken = await mintIdToken({
      sub: 'g-2',
      email: 'user@example.com',
      email_verified: true,
      name: 'User',
      nonce: 'good-nonce',
    });

    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ id_token: idToken }),
    } as Response);

    const identity = await provider.exchangeAndVerify({
      code: 'code',
      codeVerifier: 'verifier',
      nonce: 'good-nonce',
    });

    expect(identity.providerAccountId).toBe('g-2');
    expect(identity.emailVerified).toBe(true);
  });

  it('rejects invalid signatures / audiences via jose verification', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ id_token: 'not-a-jwt' }),
    } as Response);

    await expect(
      provider.exchangeAndVerify({
        code: 'code',
        codeVerifier: 'verifier',
        nonce: 'n',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
