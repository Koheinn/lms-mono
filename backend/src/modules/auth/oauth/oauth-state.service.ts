import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { AppConfig, OAuthAppTarget } from '../../../config/configuration';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  OAUTH_STATE_TTL_SECONDS,
  type OAuthConsumedState,
  type OAuthIntent,
  type OAuthPrivateStatePayload,
  type OAuthPublicStatePayload,
} from './oauth.types';

@Injectable()
export class OAuthStateService {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  createPkcePair(): { codeVerifier: string; codeChallenge: string } {
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    return { codeVerifier, codeChallenge };
  }

  createNonce(): string {
    return randomBytes(24).toString('base64url');
  }

  hashStateId(stateId: string): string {
    return createHash('sha256').update(stateId).digest('hex');
  }

  async issueState(input: {
    provider: OAuthProvider;
    codeVerifier: string;
    nonce: string;
    app: OAuthAppTarget;
    intent?: OAuthIntent;
    linkUserId?: string;
  }): Promise<{ stateToken: string; privateCookieToken: string; stateId: string }> {
    await this.purgeExpiredStates();

    const intent = input.intent ?? 'login';
    if (intent === 'link' && !input.linkUserId) {
      throw this.invalidState('INVALID_OAUTH_STATE');
    }

    const stateId = randomUUID();
    const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_SECONDS * 1000);
    const secret = this.stateSecret();

    await this.prisma.oAuthState.create({
      data: {
        stateHash: this.hashStateId(stateId),
        expiresAt,
      },
    });

    const publicPayload: OAuthPublicStatePayload = {
      typ: 'oauth_state',
      jti: stateId,
      provider: input.provider,
      app: input.app,
      intent,
    };

    const privatePayload: OAuthPrivateStatePayload = {
      typ: 'oauth_private',
      jti: stateId,
      provider: input.provider,
      codeVerifier: input.codeVerifier,
      nonce: input.nonce,
      app: input.app,
      intent,
      ...(intent === 'link' ? { linkUserId: input.linkUserId } : {}),
    };

    const [stateToken, privateCookieToken] = await Promise.all([
      new SignJWT({ ...publicPayload })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime(`${OAUTH_STATE_TTL_SECONDS}s`)
        .setJti(stateId)
        .sign(secret),
      new SignJWT({ ...privatePayload })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime(`${OAUTH_STATE_TTL_SECONDS}s`)
        .setJti(stateId)
        .sign(secret),
    ]);

    return { stateToken, privateCookieToken, stateId };
  }

  async consumeState(
    stateToken: string | undefined,
    privateCookieToken: string | undefined,
  ): Promise<OAuthConsumedState> {
    if (!stateToken || !privateCookieToken) {
      throw this.invalidState();
    }

    let publicPayload: OAuthPublicStatePayload;
    let privatePayload: OAuthPrivateStatePayload;

    try {
      const [publicVerified, privateVerified] = await Promise.all([
        jwtVerify(stateToken, this.stateSecret(), { algorithms: ['HS256'] }),
        jwtVerify(privateCookieToken, this.stateSecret(), { algorithms: ['HS256'] }),
      ]);
      publicPayload = publicVerified.payload as unknown as OAuthPublicStatePayload;
      privatePayload = privateVerified.payload as unknown as OAuthPrivateStatePayload;
    } catch {
      throw this.invalidState();
    }

    const intent = publicPayload.intent ?? 'login';
    const privateIntent = privatePayload.intent ?? 'login';

    if (
      publicPayload.typ !== 'oauth_state' ||
      privatePayload.typ !== 'oauth_private' ||
      !publicPayload.jti ||
      publicPayload.jti !== privatePayload.jti ||
      publicPayload.provider !== privatePayload.provider ||
      publicPayload.app !== privatePayload.app ||
      intent !== privateIntent ||
      (publicPayload.provider !== OAuthProvider.GOOGLE &&
        publicPayload.provider !== OAuthProvider.FACEBOOK) ||
      !privatePayload.codeVerifier ||
      (intent === 'link' && !privatePayload.linkUserId) ||
      (intent === 'login' && privatePayload.linkUserId)
    ) {
      throw this.invalidState();
    }

    const now = new Date();
    const claimed = await this.prisma.oAuthState.updateMany({
      where: {
        stateHash: this.hashStateId(publicPayload.jti),
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    });

    if (claimed.count !== 1) {
      throw this.invalidState('OAUTH_STATE_REUSED');
    }

    return {
      ...privatePayload,
      intent,
    };
  }

  async purgeExpiredStates(): Promise<number> {
    const result = await this.prisma.oAuthState.deleteMany({
      where: {
        OR: [
          { expiresAt: { lte: new Date() } },
          {
            consumedAt: {
              lte: new Date(Date.now() - OAUTH_STATE_TTL_SECONDS * 1000),
            },
          },
        ],
      },
    });
    return result.count;
  }

  private stateSecret(): Uint8Array {
    return new TextEncoder().encode(
      this.configService.getOrThrow<AppConfig['jwtAccessSecret']>('jwtAccessSecret'),
    );
  }

  private invalidState(code = 'INVALID_OAUTH_STATE'): UnauthorizedException {
    return new UnauthorizedException({
      code,
      message: 'Invalid or expired OAuth state',
    });
  }
}
