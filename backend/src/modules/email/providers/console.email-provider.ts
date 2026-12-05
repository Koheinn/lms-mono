import { Injectable, Logger } from '@nestjs/common';
import type { EmailProvider, SendEmailInput } from '../email.types';

/**
 * Development provider: logs subject/recipient only.
 * Never logs raw tokens or full action URLs.
 */
@Injectable()
export class ConsoleEmailProvider implements EmailProvider {
  private readonly logger = new Logger(ConsoleEmailProvider.name);

  async send(input: SendEmailInput): Promise<void> {
    this.logger.log(
      `[dev-email] to=${input.to} subject="${input.subject}" (body omitted; tokens not logged)`,
    );
  }
}
