import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import type { AppConfig } from '../../config/configuration';
import { EmailModule } from '../email/email.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailVerifiedGuard } from './guards/email-verified.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { OAuthAccountController } from './oauth/oauth-account.controller';
import { OAuthAccountService } from './oauth/oauth-account.service';
import { OAuthController } from './oauth/oauth.controller';
import { OAuthRedirectService } from './oauth/oauth-redirect.service';
import { OAuthService } from './oauth/oauth.service';
import { OAuthStateService } from './oauth/oauth-state.service';
import { FacebookOAuthProvider } from './oauth/providers/facebook-oauth.provider';
import { GoogleOAuthProvider } from './oauth/providers/google-oauth.provider';
import { CookieService } from './services/cookie.service';
import { EmailVerificationService } from './services/email-verification.service';
import { PasswordRecoveryService } from './services/password-recovery.service';
import { PasswordService } from './services/password.service';
import { ReauthService } from './services/reauth.service';
import { SessionService } from './services/session.service';
import { TokenService } from './services/token.service';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    EmailModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<AppConfig['jwtAccessSecret']>('jwtAccessSecret'),
        signOptions: {
          expiresIn: configService.getOrThrow<AppConfig['jwtAccessExpiresIn']>(
            'jwtAccessExpiresIn',
          ) as `${number}${'s' | 'm' | 'h' | 'd'}`,
        },
      }),
    }),
  ],
  controllers: [AuthController, OAuthController, OAuthAccountController],
  providers: [
    AuthService,
    PasswordService,
    TokenService,
    SessionService,
    CookieService,
    ReauthService,
    JwtStrategy,
    EmailVerificationService,
    PasswordRecoveryService,
    OAuthService,
    OAuthAccountService,
    OAuthStateService,
    OAuthRedirectService,
    GoogleOAuthProvider,
    FacebookOAuthProvider,
    EmailVerifiedGuard,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: EmailVerifiedGuard,
    },
  ],
  exports: [
    AuthService,
    PasswordService,
    TokenService,
    SessionService,
    OAuthService,
    OAuthAccountService,
    EmailVerifiedGuard,
  ],
})
export class AuthModule {}
