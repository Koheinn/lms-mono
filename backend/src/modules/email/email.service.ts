import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../config/configuration';
import {
  buildPasswordResetEmail,
  buildVerificationEmail,
} from './email.templates';
import { EMAIL_PROVIDER, type EmailProvider } from './email.types';

@Injectable()
export class EmailService {
  constructor(
    @Inject(EMAIL_PROVIDER) private readonly provider: EmailProvider,
    private readonly configService: ConfigService,
  ) {}

  buildClientActionUrl(path: string, token: string): string {
    const base = this.configService.getOrThrow<AppConfig['clientAppUrl']>('clientAppUrl');
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(normalizedPath, base);
    url.searchParams.set('token', token);
    return url.toString();
  }

  async sendEmailVerification(input: {
    to: string;
    name: string;
    rawToken: string;
  }): Promise<void> {
    const path = this.configService.getOrThrow<AppConfig['emailVerificationPath']>(
      'emailVerificationPath',
    );
    const expiresMinutes = this.configService.getOrThrow<
      AppConfig['emailVerificationTtlMinutes']
    >('emailVerificationTtlMinutes');
    const actionUrl = this.buildClientActionUrl(path, input.rawToken);
    const template = buildVerificationEmail({
      name: input.name,
      actionUrl,
      expiresMinutes,
    });
    await this.provider.send({
      to: input.to,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });
  }

  async sendPasswordReset(input: {
    to: string;
    name: string;
    rawToken: string;
  }): Promise<void> {
    const path = this.configService.getOrThrow<AppConfig['passwordResetPath']>(
      'passwordResetPath',
    );
    const expiresMinutes = this.configService.getOrThrow<
      AppConfig['passwordResetTtlMinutes']
    >('passwordResetTtlMinutes');
    const actionUrl = this.buildClientActionUrl(path, input.rawToken);
    const template = buildPasswordResetEmail({
      name: input.name,
      actionUrl,
      expiresMinutes,
    });
    await this.provider.send({
      to: input.to,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });
  }
}
