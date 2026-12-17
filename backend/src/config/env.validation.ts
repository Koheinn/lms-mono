import { plainToInstance, Type, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

enum NodeEnvironment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

enum CookieSameSiteEnv {
  Lax = 'lax',
  Strict = 'strict',
  None = 'none',
}

enum EmailProviderEnv {
  Console = 'console',
  Resend = 'resend',
}

class EnvironmentVariables {
  @IsEnum(NodeEnvironment)
  @IsOptional()
  NODE_ENV: NodeEnvironment = NodeEnvironment.Development;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  BACKEND_PORT = 4000;

  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  @IsUrl({ require_tld: false })
  @IsOptional()
  API_BASE_URL = 'http://localhost:4000';

  @IsString()
  @IsOptional()
  CORS_ORIGINS = 'http://localhost:3000,http://localhost:3001';

  @IsString()
  @IsNotEmpty()
  @MinLength(32)
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @IsOptional()
  JWT_ACCESS_EXPIRES_IN = '15m';

  @IsString()
  @IsOptional()
  REFRESH_TOKEN_EXPIRES_IN = '30d';

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  COOKIE_SECURE?: boolean;

  @IsEnum(CookieSameSiteEnv)
  @IsOptional()
  COOKIE_SAME_SITE: CookieSameSiteEnv = CookieSameSiteEnv.Lax;

  @IsString()
  @IsOptional()
  COOKIE_DOMAIN?: string;

  @IsString()
  @IsOptional()
  ACCESS_COOKIE_NAME = 'lms_access';

  @IsString()
  @IsOptional()
  REFRESH_COOKIE_NAME = 'lms_refresh';

  @IsString()
  @IsNotEmpty()
  GOOGLE_CLIENT_ID!: string;

  @IsString()
  @IsNotEmpty()
  GOOGLE_CLIENT_SECRET!: string;

  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  GOOGLE_CALLBACK_URL!: string;

  @IsString()
  @IsNotEmpty()
  FACEBOOK_APP_ID!: string;

  @IsString()
  @IsNotEmpty()
  FACEBOOK_APP_SECRET!: string;

  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  FACEBOOK_CALLBACK_URL!: string;

  @IsUrl({ require_tld: false })
  @IsOptional()
  OAUTH_SUCCESS_REDIRECT_ADMIN = 'http://localhost:3000/auth/callback';

  @IsUrl({ require_tld: false })
  @IsOptional()
  OAUTH_SUCCESS_REDIRECT_CLIENT = 'http://localhost:3001/auth/callback';

  @IsUrl({ require_tld: false })
  @IsOptional()
  OAUTH_FAILURE_REDIRECT_ADMIN = 'http://localhost:3000/auth/error';

  @IsUrl({ require_tld: false })
  @IsOptional()
  OAUTH_FAILURE_REDIRECT_CLIENT = 'http://localhost:3001/auth/error';

  @IsString()
  @IsOptional()
  OAUTH_REDIRECT_ALLOWLIST?: string;

  @IsEnum(EmailProviderEnv)
  @IsOptional()
  EMAIL_PROVIDER: EmailProviderEnv = EmailProviderEnv.Console;

  @IsString()
  @IsOptional()
  EMAIL_FROM = 'LMS <noreply@localhost>';

  @IsString()
  @IsOptional()
  RESEND_API_KEY?: string;

  @IsUrl({ require_tld: false })
  @IsOptional()
  CLIENT_APP_URL = 'http://localhost:3001';

  @IsString()
  @IsOptional()
  EMAIL_VERIFICATION_PATH = '/auth/verify-email';

  @IsString()
  @IsOptional()
  PASSWORD_RESET_PATH = '/auth/reset-password';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10080)
  EMAIL_VERIFICATION_TTL_MINUTES = 60;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440)
  PASSWORD_RESET_TTL_MINUTES = 30;

  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  KPAY_ACCOUNT_HINT?: string;
}

function toNumberOrUndefined(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const normalized: Record<string, unknown> = {
    NODE_ENV: config.NODE_ENV,
    DATABASE_URL: config.DATABASE_URL,
    API_BASE_URL: config.API_BASE_URL,
    CORS_ORIGINS: config.CORS_ORIGINS,
    JWT_ACCESS_SECRET: config.JWT_ACCESS_SECRET,
    JWT_ACCESS_EXPIRES_IN: config.JWT_ACCESS_EXPIRES_IN,
    REFRESH_TOKEN_EXPIRES_IN: config.REFRESH_TOKEN_EXPIRES_IN,
    COOKIE_SECURE: config.COOKIE_SECURE,
    COOKIE_SAME_SITE: config.COOKIE_SAME_SITE,
    COOKIE_DOMAIN: config.COOKIE_DOMAIN,
    ACCESS_COOKIE_NAME: config.ACCESS_COOKIE_NAME,
    REFRESH_COOKIE_NAME: config.REFRESH_COOKIE_NAME,
    GOOGLE_CLIENT_ID: config.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: config.GOOGLE_CLIENT_SECRET,
    GOOGLE_CALLBACK_URL: config.GOOGLE_CALLBACK_URL,
    FACEBOOK_APP_ID: config.FACEBOOK_APP_ID,
    FACEBOOK_APP_SECRET: config.FACEBOOK_APP_SECRET,
    FACEBOOK_CALLBACK_URL: config.FACEBOOK_CALLBACK_URL,
    OAUTH_SUCCESS_REDIRECT_ADMIN: config.OAUTH_SUCCESS_REDIRECT_ADMIN,
    OAUTH_SUCCESS_REDIRECT_CLIENT: config.OAUTH_SUCCESS_REDIRECT_CLIENT,
    OAUTH_FAILURE_REDIRECT_ADMIN: config.OAUTH_FAILURE_REDIRECT_ADMIN,
    OAUTH_FAILURE_REDIRECT_CLIENT: config.OAUTH_FAILURE_REDIRECT_CLIENT,
    OAUTH_REDIRECT_ALLOWLIST: config.OAUTH_REDIRECT_ALLOWLIST,
    EMAIL_PROVIDER: config.EMAIL_PROVIDER,
    EMAIL_FROM: config.EMAIL_FROM,
    RESEND_API_KEY: config.RESEND_API_KEY,
    CLIENT_APP_URL: config.CLIENT_APP_URL,
    EMAIL_VERIFICATION_PATH: config.EMAIL_VERIFICATION_PATH,
    PASSWORD_RESET_PATH: config.PASSWORD_RESET_PATH,
    KPAY_ACCOUNT_HINT: config.KPAY_ACCOUNT_HINT,
  };

  const port = toNumberOrUndefined(config.BACKEND_PORT);
  if (port !== undefined) {
    normalized.BACKEND_PORT = port;
  }

  const verificationTtl = toNumberOrUndefined(config.EMAIL_VERIFICATION_TTL_MINUTES);
  if (verificationTtl !== undefined) {
    normalized.EMAIL_VERIFICATION_TTL_MINUTES = verificationTtl;
  }

  const resetTtl = toNumberOrUndefined(config.PASSWORD_RESET_TTL_MINUTES);
  if (resetTtl !== undefined) {
    normalized.PASSWORD_RESET_TTL_MINUTES = resetTtl;
  }

  const validated = plainToInstance(EnvironmentVariables, normalized, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validated, {
    skipMissingProperties: false,
    whitelist: true,
    forbidNonWhitelisted: false,
  });

  if (errors.length > 0) {
    const messages = errors
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .join('; ');
    throw new Error(`Environment validation failed: ${messages}`);
  }

  if (
    validated.COOKIE_SAME_SITE === CookieSameSiteEnv.None &&
    validated.COOKIE_SECURE === false
  ) {
    throw new Error(
      'Environment validation failed: COOKIE_SAME_SITE=none requires COOKIE_SECURE=true',
    );
  }

  if (
    validated.EMAIL_PROVIDER === EmailProviderEnv.Resend &&
    !validated.RESEND_API_KEY
  ) {
    throw new Error(
      'Environment validation failed: RESEND_API_KEY is required when EMAIL_PROVIDER=resend',
    );
  }

  return validated;
}
