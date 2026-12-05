import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { User, UserAccountStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { toAuthUserDto, type AuthUserDto } from './dto/auth-user.dto';
import { CookieService } from './services/cookie.service';
import { PasswordService } from './services/password.service';
import { ReauthService } from './services/reauth.service';
import { SessionService } from './services/session.service';
import { TokenService } from './services/token.service';
import type { Response } from 'express';

export type AuthenticatedSessionResult = {
  user: AuthUserDto;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly sessionService: SessionService,
    private readonly cookieService: CookieService,
    private readonly reauthService: ReauthService,
  ) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  async register(dto: RegisterDto): Promise<AuthUserDto> {
    const email = this.normalizeEmail(dto.email);
    const passwordHash = await this.passwordService.hash(dto.password);

    try {
      const user = await this.prisma.user.create({
        data: {
          name: dto.name.trim(),
          email,
          passwordHash,
          role: UserRole.STUDENT,
          status: UserAccountStatus.ACTIVE,
        },
      });

      return toAuthUserDto(user);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'An account with this email already exists',
        });
      }
      throw error;
    }
  }

  async login(
    dto: LoginDto,
    response: Response,
  ): Promise<AuthenticatedSessionResult> {
    const email = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.passwordHash) {
      throw this.invalidCredentials();
    }

    const passwordValid = await this.passwordService.verify(
      user.passwordHash,
      dto.password,
    );
    if (!passwordValid) {
      throw this.invalidCredentials();
    }

    if (user.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account is not allowed to authenticate',
      });
    }

    await this.issueSessionCookies(user, response);
    return { user: toAuthUserDto(user) };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    response: Response,
  ): Promise<AuthenticatedSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid or expired refresh token',
      });
    }

    const rotated = await this.sessionService.rotateSession(rawRefreshToken);
    const accessToken = await this.tokenService.signAccessToken(
      rotated.user.id,
      rotated.user.role,
      rotated.user.tokenVersion,
    );
    this.cookieService.setAuthCookies(
      response,
      accessToken,
      rotated.rawRefreshToken,
    );

    return { user: toAuthUserDto(rotated.user) };
  }

  async logout(
    rawRefreshToken: string | undefined,
    response: Response,
  ): Promise<void> {
    await this.sessionService.revokeByRawToken(rawRefreshToken);
    this.cookieService.clearAuthCookies(response);
    this.cookieService.clearReauthCookie(response);
  }

  async logoutAll(userId: string, response: Response): Promise<void> {
    await this.sessionService.revokeAllForUser(userId);
    this.cookieService.clearAuthCookies(response);
    this.cookieService.clearReauthCookie(response);
  }

  async reauthenticate(
    userId: string,
    password: string,
    response: Response,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== UserAccountStatus.ACTIVE || !user.passwordHash) {
      throw new UnauthorizedException({
        code: 'REAUTH_FAILED',
        message: 'Unable to reauthenticate',
      });
    }

    const valid = await this.passwordService.verify(user.passwordHash, password);
    if (!valid) {
      throw new UnauthorizedException({
        code: 'REAUTH_FAILED',
        message: 'Unable to reauthenticate',
      });
    }

    const reauthToken = await this.reauthService.issueToken(user.id);
    this.cookieService.setReauthCookie(
      response,
      reauthToken,
      this.reauthService.ttlMs(),
    );
    return { message: 'Reauthentication successful' };
  }

  async getMe(userId: string): Promise<AuthUserDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }
    return toAuthUserDto(user);
  }

  async validateUserForAccess(
    userId: string,
    tokenVersion?: number,
  ): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    if (
      tokenVersion !== undefined &&
      tokenVersion !== user.tokenVersion
    ) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    return user;
  }

  /** Shared by password login, OAuth callbacks, and password change. */
  async establishSession(user: User, response: Response): Promise<void> {
    if (user.status !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account is not allowed to authenticate',
      });
    }

    const accessToken = await this.tokenService.signAccessToken(
      user.id,
      user.role,
      user.tokenVersion,
    );
    const { rawRefreshToken } = await this.sessionService.createSession(user.id);
    this.cookieService.setAuthCookies(response, accessToken, rawRefreshToken);
    const reauthToken = await this.reauthService.issueToken(user.id);
    this.cookieService.setReauthCookie(
      response,
      reauthToken,
      this.reauthService.ttlMs(),
    );
  }

  private async issueSessionCookies(user: User, response: Response): Promise<void> {
    await this.establishSession(user, response);
  }

  private invalidCredentials(): UnauthorizedException {
    return new UnauthorizedException({
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });
  }
}
