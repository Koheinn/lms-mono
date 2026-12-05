import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../../config/configuration';
import type { EmailProvider, SendEmailInput } from '../email.types';

@Injectable()
export class ResendEmailProvider implements EmailProvider {
  private readonly logger = new Logger(ResendEmailProvider.name);

  constructor(private readonly configService: ConfigService) {}

  async send(input: SendEmailInput): Promise<void> {
    const apiKey = this.configService.get<AppConfig['resendApiKey']>('resendApiKey');
    const from = this.configService.getOrThrow<AppConfig['emailFrom']>('emailFrom');

    if (!apiKey) {
      throw new ServiceUnavailableException({
        code: 'EMAIL_PROVIDER_UNAVAILABLE',
        message: 'Email delivery is not configured',
      });
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
    });

    if (!response.ok) {
      this.logger.error(`Resend delivery failed with status ${response.status}`);
      throw new ServiceUnavailableException({
        code: 'EMAIL_DELIVERY_FAILED',
        message: 'Unable to send email at this time',
      });
    }
  }
}
