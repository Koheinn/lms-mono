import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../config/configuration';
import { EmailService } from './email.service';
import { EMAIL_PROVIDER } from './email.types';
import { ConsoleEmailProvider } from './providers/console.email-provider';
import { ResendEmailProvider } from './providers/resend.email-provider';

@Module({
  imports: [ConfigModule],
  providers: [
    ConsoleEmailProvider,
    ResendEmailProvider,
    {
      provide: EMAIL_PROVIDER,
      inject: [ConfigService, ConsoleEmailProvider, ResendEmailProvider],
      useFactory: (
        configService: ConfigService,
        consoleProvider: ConsoleEmailProvider,
        resendProvider: ResendEmailProvider,
      ) => {
        const provider =
          configService.getOrThrow<AppConfig['emailProvider']>('emailProvider');
        return provider === 'resend' ? resendProvider : consoleProvider;
      },
    },
    EmailService,
  ],
  exports: [EmailService],
})
export class EmailModule {}
