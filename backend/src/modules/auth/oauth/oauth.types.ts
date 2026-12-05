import type { OAuthProvider } from '@prisma/client';
import type { OAuthAppTarget } from '../../../config/configuration';

export type OAuthProviderIdentity = {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
};

export type OAuthIntent = 'login' | 'link';

/** Sent to the provider in the `state` query param (no secrets / no user ids). */
export type OAuthPublicStatePayload = {
  typ: 'oauth_state';
  jti: string;
  provider: OAuthProvider;
  app: OAuthAppTarget;
  intent: OAuthIntent;
};

/** Stored only in the HTTP-only OAuth cookie (PKCE + nonce + link binding). */
export type OAuthPrivateStatePayload = {
  typ: 'oauth_private';
  jti: string;
  provider: OAuthProvider;
  codeVerifier: string;
  nonce: string;
  app: OAuthAppTarget;
  intent: OAuthIntent;
  /** Bound only in the private cookie for authenticated account-linking flows. */
  linkUserId?: string;
};

export type OAuthConsumedState = OAuthPrivateStatePayload;

export type OAuthStartResult = {
  authorizationUrl: string;
  stateToken: string;
  stateId: string;
};

export const OAUTH_STATE_COOKIE = 'lms_oauth_state';
export const OAUTH_STATE_TTL_SECONDS = 600;
export const REAUTH_COOKIE = 'lms_reauth';
export const REAUTH_TTL_SECONDS = 900;
