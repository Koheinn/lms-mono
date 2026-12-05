import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserAccountStatus } from '@prisma/client';
import type { Response } from 'express';
import type { AppConfig } from '../../../config/configuration';
import { PrismaService } from '../../../prisma/prisma.service';
import { EmailService } from '../../email/email.service';
import { AuthService } from '../auth.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { TokenService } from './token.service';

const GENERIC_FORGOT_MESSAGE =
  'If an eligible account exists, a password reset email has been sent.';

@Injectable()
export class PasswordRecoveryService {
  private readonly logger = new Logger(PasswordRecoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly sessionService: SessionService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {}

  async forgotPassword(emailRaw: string): Promise<{ message: string }> {
    const email = this.authService.normalizeEmail(emailRaw);
    const user = await this.prisma.user.findUnique({ where: { email } });

    // Eligible: active account with a password. OAuth-only looks the same publicly.
    if (
      user &&
      user.status === UserAccountStatus.ACTIVE &&
      user.passwordHash
    ) {
      await this.issueAndSend(user.id, user.email, user.name);
    }

    return { message: GENERIC_FORGOT_MESSAGE };
  }

  async resetPassword(input: {
    token: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const tokenHash = this.tokenService.hashOpaqueToken(input.token);
    const now = new Date();

    const existing = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !existing ||
      existing.consumedAt ||
      existing.expiresAt <= now ||
      existing.user.status !== UserAccountStatus.ACTIVE
    ) {
      throw new BadRequestException({
        code: 'INVALID_RESET_TOKEN',
        message: 'Invalid or expired reset token',
      });
    }

    const claimed = await this.prisma.passwordResetToken.updateMany({
      where: {
        id: existing.id,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    });

    if (claimed.count !== 1) {
      throw new BadRequestException({
        code: 'INVALID_RESET_TOKEN',
        message: 'Invalid or expired reset token',
      });
    }

    const passwordHash = await this.passwordService.hash(input.newPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.userId },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.passwordResetToken.updateMany({
        where: {
          userId: existing.userId,
          consumedAt: null,
        },
        data: { consumedAt: now },
      });
      await tx.refreshSession.updateMany({
        where: {
          userId: existing.userId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
    });

    return { message: 'Password has been reset successfully' };
  }

  /**
   * Authenticated password change.
   * Revokes all refresh sessions, bumps tokenVersion, then re-issues cookies
   * for the current browser so the caller stays signed in.
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    response: Response,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    if (!user.passwordHash) {
      throw new ForbiddenException({
        code: 'PASSWORD_NOT_SET',
        message: 'This account does not have a password. Use password reset or link a password later.',
      });
    }

    const currentValid = await this.passwordService.verify(
      user.passwordHash,
      currentPassword,
    );
    if (!currentValid) {
      throw new UnauthorizedException({
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect',
      });
    }

    if (currentPassword === newPassword) {
      throw new BadRequestException({
        code: 'PASSWORD_REUSE',
        message: 'New password must be different from the current password',
      });
    }

    const passwordHash = await this.passwordService.hash(newPassword);
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.refreshSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return next;
    });

    await this.authService.establishSession(updated, response);
    return { message: 'Password changed successfully' };
  }

  private async issueAndSend(
    userId: string,
    email: string,
    name: string,
  ): Promise<void> {
    const ttlMinutes = this.configService.getOrThrow<
      AppConfig['passwordResetTtlMinutes']
    >('passwordResetTtlMinutes');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000);
    const rawToken = this.tokenService.createOpaqueActionToken();
    const tokenHash = this.tokenService.hashOpaqueToken(rawToken);

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: now },
      });
      await tx.passwordResetToken.create({
        data: { userId, tokenHash, expiresAt },
      });
    });

    try {
      await this.emailService.sendPasswordReset({
        to: email,
        name,
        rawToken,
      });
    } catch (error) {
      this.logger.error(
        `Failed to send password reset email for user ${userId}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }
}
