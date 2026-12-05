import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { User } from '@prisma/client';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { AuthUserDto } from './dto/auth-user.dto';
import { ConfirmTokenDto, EmailOnlyDto } from './dto/email.dto';
import { LoginDto } from './dto/login.dto';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto/password.dto';
import { ReauthDto } from './dto/reauth.dto';
import { RegisterDto } from './dto/register.dto';
import { SessionDto } from './dto/session.dto';
import { CsrfOriginGuard } from './guards/csrf-origin.guard';
import { CookieService } from './services/cookie.service';
import { EmailVerificationService } from './services/email-verification.service';
import { PasswordRecoveryService } from './services/password-recovery.service';
import { SessionService } from './services/session.service';

@ApiTags('auth')
@ApiCookieAuth('lms_access')
@Controller('auth')
@UseGuards(CsrfOriginGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly cookieService: CookieService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly passwordRecoveryService: PasswordRecoveryService,
    private readonly sessionService: SessionService,
  ) {}

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Register a student account',
    description:
      'Public registration always creates STUDENT + ACTIVE with unverified email. Role/status from the client are ignored/rejected by DTO whitelist.',
  })
  @ApiCreatedResponse({ type: AuthUserDto })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Login with email and password',
    description: 'Sets HTTP-only access and refresh cookies on success.',
  })
  @ApiOkResponse({ type: AuthUserDto })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(dto, response);
    return result.user;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Rotate refresh token and issue a new access cookie',
  })
  @ApiOkResponse({ type: AuthUserDto })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.cookieService.readRefreshToken(
      request.cookies as Record<string, string | undefined>,
    );
    const result = await this.authService.refresh(refreshToken, response);
    return result.user;
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Logout current session',
    description: 'Revokes the current refresh session and clears auth cookies. Idempotent.',
  })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const refreshToken = this.cookieService.readRefreshToken(
      request.cookies as Record<string, string | undefined>,
    );
    await this.authService.logout(refreshToken, response);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Logout all sessions for the current user',
  })
  async logoutAll(
    @CurrentUser() user: User,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.logoutAll(user.id, response);
  }

  @Get('me')
  @ApiOperation({
    summary: 'Return the authenticated user profile',
    description:
      'Legacy auth profile shape. Prefer GET /users/me for linked providers and hasPassword.',
  })
  @ApiOkResponse({ type: AuthUserDto })
  async me(@CurrentUser() user: User) {
    return this.authService.getMe(user.id);
  }

  @Post('reauth')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Step-up reauthentication',
    description:
      'Verifies the current password and sets a short-lived HTTP-only `lms_reauth` cookie required for OAuth link/unlink.',
  })
  async reauth(
    @CurrentUser() user: User,
    @Body() dto: ReauthDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.authService.reauthenticate(user.id, dto.password, response);
  }

  @Get('sessions')
  @ApiOperation({
    summary: 'List active refresh sessions for the current user',
    description:
      'Returns safe metadata only (id, timestamps, current flag). Token hashes are never exposed.',
  })
  @ApiOkResponse({ type: [SessionDto] })
  async listSessions(
    @CurrentUser() user: User,
    @Req() request: Request,
  ): Promise<SessionDto[]> {
    const refreshToken = this.cookieService.readRefreshToken(
      request.cookies as Record<string, string | undefined>,
    );
    return this.sessionService.listActiveSessions(user.id, refreshToken);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Revoke a single refresh session owned by the current user',
    description:
      'Cannot revoke another user\'s session (returns not found). Revoking the current session requires a subsequent refresh/login.',
  })
  async revokeSession(
    @CurrentUser() user: User,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    await this.sessionService.revokeOwnedSession(user.id, sessionId);
  }

  @Delete('sessions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Revoke all other refresh sessions',
    description:
      'Keeps the current browser session (identified by the refresh cookie) and revokes every other active session for this user.',
  })
  async revokeOtherSessions(
    @CurrentUser() user: User,
    @Req() request: Request,
  ) {
    const refreshToken = this.cookieService.readRefreshToken(
      request.cookies as Record<string, string | undefined>,
    );
    return this.sessionService.revokeOtherSessions(user.id, refreshToken);
  }

  @Public()
  @Post('email/verify/request')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Request email verification',
    description:
      'Always returns a generic message. Sends a verification email only for active, unverified accounts.',
  })
  async requestEmailVerification(@Body() dto: EmailOnlyDto) {
    return this.emailVerificationService.requestByEmail(dto.email);
  }

  @Public()
  @Post('email/verify/confirm')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Confirm email verification token',
  })
  async confirmEmailVerification(@Body() dto: ConfirmTokenDto) {
    return this.emailVerificationService.confirm(dto.token);
  }

  @Post('email/verify/resend')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Resend verification email for the authenticated user',
    description: 'Supersedes outstanding verification tokens. Does not change email.',
  })
  async resendEmailVerification(@CurrentUser() user: User) {
    return this.emailVerificationService.resendForUser(user.id);
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Request password reset email',
    description:
      'Enumeration-safe. Eligible password accounts receive a short-lived reset link; OAuth-only accounts look identical publicly.',
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.passwordRecoveryService.forgotPassword(dto.email);
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Reset password with email token',
    description:
      'Consumes the token, updates Argon2id hash, revokes all refresh sessions, and bumps tokenVersion so old access JWTs fail.',
  })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.passwordRecoveryService.resetPassword({
      token: dto.token,
      newPassword: dto.newPassword,
    });
  }

  @Post('password/change')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Change password while authenticated',
    description:
      'Verifies the current password, updates the hash, revokes all refresh sessions, bumps tokenVersion, then re-issues cookies for the current browser.',
  })
  async changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.passwordRecoveryService.changePassword(
      user.id,
      dto.currentPassword,
      dto.newPassword,
      response,
    );
  }
}
