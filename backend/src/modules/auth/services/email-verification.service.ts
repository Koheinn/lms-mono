import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserAccountStatus } from '@prisma/client';
import type { AppConfig } from '../../../config/configuration';
import { PrismaService } from '../../../prisma/prisma.service';
import { EmailService } from '../../email/email.service';
import { AuthService } from '../auth.service';
import { TokenService } from './token.service';

const GENERIC_REQUEST_MESSAGE =
  'If an eligible account exists, a verification email has been sent.';

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly tokenService: TokenService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {}

  async requestByEmail(emailRaw: string): Promise<{ message: string }> {
    const email = this.authService.normalizeEmail(emailRaw);
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (
      user &&
      user.status === UserAccountStatus.ACTIVE &&
      user.emailVerifiedAt === null
    ) {
      await this.issueAndSend(user.id, user.email, user.name);
    }

    return { message: GENERIC_REQUEST_MESSAGE };
  }

  async resendForUser(userId: string): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== UserAccountStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'VERIFICATION_NOT_ALLOWED',
        message: 'Unable to resend verification email',
      });
    }

    if (user.emailVerifiedAt) {
      return { message: 'Email is already verified' };
    }

    await this.issueAndSend(user.id, user.email, user.name);
    return { message: 'If eligible, a verification email has been sent.' };
  }

  async confirm(rawToken: string): Promise<{ message: string }> {
    const tokenHash = this.tokenService.hashOpaqueToken(rawToken);
    const now = new Date();

    const existing = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new BadRequestException({
        code: 'INVALID_VERIFICATION_TOKEN',
        message: 'Invalid or expired verification token',
      });
    }

    if (existing.user.emailVerifiedAt) {
      return { message: 'Email is already verified' };
    }

    if (existing.consumedAt || existing.expiresAt <= now) {
      throw new BadRequestException({
        code: 'INVALID_VERIFICATION_TOKEN',
        message: 'Invalid or expired verification token',
      });
    }

    const claimed = await this.prisma.emailVerificationToken.updateMany({
      where: {
        id: existing.id,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    });

    if (claimed.count !== 1) {
      throw new BadRequestException({
        code: 'INVALID_VERIFICATION_TOKEN',
        message: 'Invalid or expired verification token',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.userId },
        data: { emailVerifiedAt: now },
      });
      await tx.emailVerificationToken.updateMany({
        where: {
          userId: existing.userId,
          consumedAt: null,
          id: { not: existing.id },
        },
        data: { consumedAt: now },
      });
    });

    return { message: 'Email verified successfully' };
  }

  private async issueAndSend(
    userId: string,
    email: string,
    name: string,
  ): Promise<void> {
    const ttlMinutes = this.configService.getOrThrow<
      AppConfig['emailVerificationTtlMinutes']
    >('emailVerificationTtlMinutes');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000);
    const rawToken = this.tokenService.createOpaqueActionToken();
    const tokenHash = this.tokenService.hashOpaqueToken(rawToken);

    await this.prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: now },
      });
      await tx.emailVerificationToken.create({
        data: { userId, tokenHash, expiresAt },
      });
    });

    try {
      await this.emailService.sendEmailVerification({
        to: email,
        name,
        rawToken,
      });
    } catch (error) {
      this.logger.error(
        `Failed to send verification email for user ${userId}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }
}
