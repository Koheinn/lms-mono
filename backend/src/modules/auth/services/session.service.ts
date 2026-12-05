import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RefreshSession, User } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import type { AppConfig } from '../../../config/configuration';
import type { SessionDto } from '../dto/session.dto';
import { parseDurationToMs } from './duration.util';
import { TokenService } from './token.service';

export type SessionWithUser = RefreshSession & { user: User };

export type RotatedSession = {
  rawRefreshToken: string;
  session: RefreshSession;
  user: User;
};

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
    private readonly configService: ConfigService,
  ) {}

  private refreshTtlMs(): number {
    return parseDurationToMs(
      this.configService.getOrThrow<AppConfig['refreshTokenExpiresIn']>(
        'refreshTokenExpiresIn',
      ),
    );
  }

  async createSession(userId: string): Promise<{ rawRefreshToken: string; session: RefreshSession }> {
    const rawRefreshToken = this.tokenService.createOpaqueRefreshToken();
    const refreshTokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const familyId = this.tokenService.createFamilyId();
    const expiresAt = new Date(Date.now() + this.refreshTtlMs());

    const session = await this.prisma.refreshSession.create({
      data: {
        userId,
        refreshTokenHash,
        familyId,
        expiresAt,
      },
    });

    return { rawRefreshToken, session };
  }

  async rotateSession(rawRefreshToken: string): Promise<RotatedSession> {
    const presentedHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.refreshSession.findUnique({
        where: { refreshTokenHash: presentedHash },
        include: { user: true },
      });

      if (!existing) {
        throw new UnauthorizedException({
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Invalid or expired refresh token',
        });
      }

      const alreadyRotated =
        existing.revokedAt !== null || existing.replacedBySessionId !== null;

      if (alreadyRotated) {
        await tx.refreshSession.updateMany({
          where: {
            familyId: existing.familyId,
            revokedAt: null,
          },
          data: { revokedAt: now },
        });

        throw new UnauthorizedException({
          code: 'REFRESH_TOKEN_REUSE',
          message: 'Invalid or expired refresh token',
        });
      }

      if (existing.expiresAt <= now) {
        await tx.refreshSession.update({
          where: { id: existing.id },
          data: { revokedAt: now },
        });

        throw new UnauthorizedException({
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Invalid or expired refresh token',
        });
      }

      if (existing.user.status !== 'ACTIVE') {
        await tx.refreshSession.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: { revokedAt: now },
        });

        throw new UnauthorizedException({
          code: 'ACCOUNT_SUSPENDED',
          message: 'Account is not allowed to authenticate',
        });
      }

      const rawRefreshTokenNext = this.tokenService.createOpaqueRefreshToken();
      const nextHash = this.tokenService.hashRefreshToken(rawRefreshTokenNext);
      const expiresAt = new Date(Date.now() + this.refreshTtlMs());

      const nextSession = await tx.refreshSession.create({
        data: {
          userId: existing.userId,
          refreshTokenHash: nextHash,
          familyId: existing.familyId,
          expiresAt,
        },
      });

      const claimed = await tx.refreshSession.updateMany({
        where: {
          id: existing.id,
          revokedAt: null,
          replacedBySessionId: null,
        },
        data: {
          revokedAt: now,
          replacedBySessionId: nextSession.id,
        },
      });

      if (claimed.count !== 1) {
        await tx.refreshSession.update({
          where: { id: nextSession.id },
          data: { revokedAt: now },
        });

        throw new UnauthorizedException({
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Invalid or expired refresh token',
        });
      }

      return {
        rawRefreshToken: rawRefreshTokenNext,
        session: nextSession,
        user: existing.user,
      };
    });
  }

  async revokeByRawToken(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }

    const refreshTokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const now = new Date();

    await this.prisma.refreshSession.updateMany({
      where: {
        refreshTokenHash,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });
  }

  async revokeAllForUser(userId: string): Promise<number> {
    const result = await this.prisma.refreshSession.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    return result.count;
  }

  async listActiveSessions(
    userId: string,
    rawRefreshToken: string | undefined,
  ): Promise<SessionDto[]> {
    const now = new Date();
    const sessions = await this.prisma.refreshSession.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
        replacedBySessionId: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    const currentHash = rawRefreshToken
      ? this.tokenService.hashRefreshToken(rawRefreshToken)
      : null;

    return sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      current: currentHash !== null && session.refreshTokenHash === currentHash,
    }));
  }

  async revokeOwnedSession(
    userId: string,
    sessionId: string,
  ): Promise<void> {
    const session = await this.prisma.refreshSession.findUnique({
      where: { id: sessionId },
    });

    if (!session || session.userId !== userId) {
      // Do not reveal whether the session exists for another user.
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'Session not found',
      });
    }

    if (session.revokedAt !== null) {
      return;
    }

    await this.prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Revokes every active refresh session except the one presented by the
   * current browser (when a valid refresh cookie is present).
   * The current session remains usable; access cookies are unchanged.
   */
  async revokeOtherSessions(
    userId: string,
    rawRefreshToken: string | undefined,
  ): Promise<{ revokedCount: number }> {
    if (!rawRefreshToken) {
      throw new ForbiddenException({
        code: 'CURRENT_SESSION_REQUIRED',
        message: 'Current session is required to revoke other sessions',
      });
    }

    const currentHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const current = await this.prisma.refreshSession.findUnique({
      where: { refreshTokenHash: currentHash },
    });

    if (
      !current ||
      current.userId !== userId ||
      current.revokedAt !== null ||
      current.expiresAt <= new Date()
    ) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid or expired refresh token',
      });
    }

    const result = await this.prisma.refreshSession.updateMany({
      where: {
        userId,
        revokedAt: null,
        id: { not: current.id },
      },
      data: { revokedAt: new Date() },
    });

    return { revokedCount: result.count };
  }
}
