import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider } from '@prisma/client';
import { OAuthStateService } from './oauth-state.service';

describe('OAuthStateService', () => {
  const configService = {
    getOrThrow: jest.fn().mockReturnValue(
      'dev_only_replace_with_long_random_secret_32chars_min',
    ),
  } as unknown as ConfigService;

  const prisma = {
    oAuthState: {
      create: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };

  const service = new OAuthStateService(configService, prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.oAuthState.deleteMany.mockResolvedValue({ count: 0 });
    prisma.oAuthState.create.mockResolvedValue({ id: 'row' });
  });

  it('issues public state without secrets and persists a hashed state id', async () => {
    const { codeVerifier } = service.createPkcePair();
    const nonce = service.createNonce();
    const { stateToken, privateCookieToken, stateId } = await service.issueState({
      provider: OAuthProvider.GOOGLE,
      codeVerifier,
      nonce,
      app: 'client',
    });

    expect(stateToken).not.toContain(codeVerifier);
    expect(prisma.oAuthState.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        stateHash: service.hashStateId(stateId),
        expiresAt: expect.any(Date),
      }),
    });

    prisma.oAuthState.updateMany.mockResolvedValue({ count: 1 });
    const payload = await service.consumeState(stateToken, privateCookieToken);
    expect(payload.codeVerifier).toBe(codeVerifier);
    expect(payload.nonce).toBe(nonce);
  });

  it('rejects replayed state when the DB claim fails', async () => {
    const { codeVerifier } = service.createPkcePair();
    const { stateToken, privateCookieToken } = await service.issueState({
      provider: OAuthProvider.GOOGLE,
      codeVerifier,
      nonce: service.createNonce(),
      app: 'client',
    });

    prisma.oAuthState.updateMany.mockResolvedValue({ count: 1 });
    await service.consumeState(stateToken, privateCookieToken);

    prisma.oAuthState.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.consumeState(stateToken, privateCookieToken),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OAUTH_STATE_REUSED' }),
    });
  });

  it('rejects concurrent consumers so only one updateMany succeeds', async () => {
    const { codeVerifier } = service.createPkcePair();
    const { stateToken, privateCookieToken } = await service.issueState({
      provider: OAuthProvider.FACEBOOK,
      codeVerifier,
      nonce: service.createNonce(),
      app: 'client',
    });

    let calls = 0;
    prisma.oAuthState.updateMany.mockImplementation(async () => {
      calls += 1;
      return { count: calls === 1 ? 1 : 0 };
    });

    const results = await Promise.allSettled([
      service.consumeState(stateToken, privateCookieToken),
      service.consumeState(stateToken, privateCookieToken),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject({
      status: 'rejected',
      reason: expect.any(UnauthorizedException),
    });
  });

  it('rejects expired state rows (updateMany finds nothing)', async () => {
    const { codeVerifier } = service.createPkcePair();
    const { stateToken, privateCookieToken } = await service.issueState({
      provider: OAuthProvider.GOOGLE,
      codeVerifier,
      nonce: service.createNonce(),
      app: 'admin',
    });

    prisma.oAuthState.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.consumeState(stateToken, privateCookieToken),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('persists consumption in Prisma so another instance would see reuse', async () => {
    const { codeVerifier } = service.createPkcePair();
    const issued = await service.issueState({
      provider: OAuthProvider.GOOGLE,
      codeVerifier,
      nonce: service.createNonce(),
      app: 'client',
    });

    // Simulate a fresh service instance sharing the same Prisma store.
    const otherInstance = new OAuthStateService(configService, prisma as never);
    prisma.oAuthState.updateMany.mockResolvedValueOnce({ count: 1 });
    await otherInstance.consumeState(issued.stateToken, issued.privateCookieToken);

    prisma.oAuthState.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.consumeState(issued.stateToken, issued.privateCookieToken),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OAUTH_STATE_REUSED' }),
    });
  });

  it('rejects missing cookie binding and tampered state', async () => {
    await expect(service.consumeState(undefined, 'x')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.consumeState('not-a-jwt', 'x')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('binds link intent to linkUserId only in the private cookie payload', async () => {
    const { codeVerifier } = service.createPkcePair();
    const { stateToken, privateCookieToken } = await service.issueState({
      provider: OAuthProvider.GOOGLE,
      codeVerifier,
      nonce: service.createNonce(),
      app: 'client',
      intent: 'link',
      linkUserId: 'user-123',
    });

    expect(stateToken).not.toContain('user-123');

    prisma.oAuthState.updateMany.mockResolvedValue({ count: 1 });
    const payload = await service.consumeState(stateToken, privateCookieToken);
    expect(payload.intent).toBe('link');
    expect(payload.linkUserId).toBe('user-123');
  });

  it('rejects link intent without linkUserId', async () => {
    await expect(
      service.issueState({
        provider: OAuthProvider.GOOGLE,
        codeVerifier: 'verifier',
        nonce: 'nonce',
        app: 'client',
        intent: 'link',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
