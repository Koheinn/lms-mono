export type CookieSameSite = 'lax' | 'strict' | 'none';

export type OAuthAppTarget = 'admin' | 'client';

export type EmailProviderName = 'console' | 'resend';

export type AppConfig = {
  nodeEnv: string;
  port: number;
  apiBaseUrl: string;
  corsOrigins: string[];
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtAccessExpiresIn: string;
  refreshTokenExpiresIn: string;
  cookieSecure: boolean;
  cookieSameSite: CookieSameSite;
  cookieDomain?: string;
  accessCookieName: string;
  refreshCookieName: string;
  googleClientId: string;
  googleClientSecret: string;
  googleCallbackUrl: string;
  facebookAppId: string;
  facebookAppSecret: string;
  facebookCallbackUrl: string;
  oauthSuccessRedirectAdmin: string;
  oauthSuccessRedirectClient: string;
  oauthFailureRedirectAdmin: string;
  oauthFailureRedirectClient: string;
  oauthRedirectAllowlist: string[];
  emailProvider: EmailProviderName;
  emailFrom: string;
  resendApiKey?: string;
  clientAppUrl: string;
  emailVerificationPath: string;
  passwordResetPath: string;
  emailVerificationTtlMinutes: number;
  passwordResetTtlMinutes: number;
  /** Platform KPay account hint when a course does not set its own. */
  kpayAccountHint?: string;
};

function parseSameSite(value: string | undefined): CookieSameSite {
  const normalized = (value ?? 'lax').toLowerCase();
  if (normalized === 'strict' || normalized === 'none' || normalized === 'lax') {
    return normalized;
  }
  return 'lax';
}

function parseCsv(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseEmailProvider(value: string | undefined): EmailProviderName {
  return value === 'resend' ? 'resend' : 'console';
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export default (): AppConfig => {
  const oauthSuccessRedirectAdmin =
    process.env.OAUTH_SUCCESS_REDIRECT_ADMIN ?? 'http://localhost:3000/auth/callback';
  const oauthSuccessRedirectClient =
    process.env.OAUTH_SUCCESS_REDIRECT_CLIENT ?? 'http://localhost:3001/auth/callback';
  const oauthFailureRedirectAdmin =
    process.env.OAUTH_FAILURE_REDIRECT_ADMIN ?? 'http://localhost:3000/auth/error';
  const oauthFailureRedirectClient =
    process.env.OAUTH_FAILURE_REDIRECT_CLIENT ?? 'http://localhost:3001/auth/error';

  const configuredAllowlist = parseCsv(process.env.OAUTH_REDIRECT_ALLOWLIST);
  const oauthRedirectAllowlist = Array.from(
    new Set([
      ...configuredAllowlist,
      oauthSuccessRedirectAdmin,
      oauthSuccessRedirectClient,
      oauthFailureRedirectAdmin,
      oauthFailureRedirectClient,
    ]),
  );

  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number.parseInt(process.env.BACKEND_PORT ?? '4000', 10),
    apiBaseUrl: process.env.API_BASE_URL ?? 'http://localhost:4000',
    corsOrigins: parseCsv(
      process.env.CORS_ORIGINS ?? 'http://localhost:3000,http://localhost:3001',
    ),
    databaseUrl: process.env.DATABASE_URL ?? '',
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? '',
    jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN ?? '30d',
    cookieSecure:
      process.env.COOKIE_SECURE !== undefined
        ? process.env.COOKIE_SECURE === 'true'
        : (process.env.NODE_ENV ?? 'development') === 'production',
    cookieSameSite: parseSameSite(process.env.COOKIE_SAME_SITE),
    cookieDomain: process.env.COOKIE_DOMAIN?.trim() || undefined,
    accessCookieName: process.env.ACCESS_COOKIE_NAME ?? 'lms_access',
    refreshCookieName: process.env.REFRESH_COOKIE_NAME ?? 'lms_refresh',
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    googleCallbackUrl:
      process.env.GOOGLE_CALLBACK_URL ??
      'http://localhost:4000/api/v1/auth/google/callback',
    facebookAppId: process.env.FACEBOOK_APP_ID ?? '',
    facebookAppSecret: process.env.FACEBOOK_APP_SECRET ?? '',
    facebookCallbackUrl:
      process.env.FACEBOOK_CALLBACK_URL ??
      'http://localhost:4000/api/v1/auth/facebook/callback',
    oauthSuccessRedirectAdmin,
    oauthSuccessRedirectClient,
    oauthFailureRedirectAdmin,
    oauthFailureRedirectClient,
    oauthRedirectAllowlist,
    emailProvider: parseEmailProvider(process.env.EMAIL_PROVIDER),
    emailFrom: process.env.EMAIL_FROM ?? 'LMS <noreply@localhost>',
    resendApiKey: process.env.RESEND_API_KEY?.trim() || undefined,
    clientAppUrl: process.env.CLIENT_APP_URL ?? 'http://localhost:3001',
    emailVerificationPath:
      process.env.EMAIL_VERIFICATION_PATH ?? '/verify-email',
    passwordResetPath: process.env.PASSWORD_RESET_PATH ?? '/reset-password',
    emailVerificationTtlMinutes: parsePositiveInt(
      process.env.EMAIL_VERIFICATION_TTL_MINUTES,
      60,
    ),
    passwordResetTtlMinutes: parsePositiveInt(
      process.env.PASSWORD_RESET_TTL_MINUTES,
      30,
    ),
    kpayAccountHint: process.env.KPAY_ACCOUNT_HINT?.trim() || undefined,
  };
};
