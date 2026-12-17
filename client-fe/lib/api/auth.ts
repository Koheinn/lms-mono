import { apiRequest, getOAuthStartUrl } from "./client";
import type {
  AuthUser,
  LinkedProvider,
  OAuthProvider,
  SessionInfo,
  UserProfile,
} from "./types";

export async function registerStudent(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  return apiRequest<AuthUser>("/auth/register", {
    method: "POST",
    body: input,
    retryOnUnauthorized: false,
  });
}

export async function loginWithPassword(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  return apiRequest<AuthUser>("/auth/login", {
    method: "POST",
    body: input,
    retryOnUnauthorized: false,
  });
}

export async function refreshSession(): Promise<AuthUser> {
  return apiRequest<AuthUser>("/auth/refresh", {
    method: "POST",
    retryOnUnauthorized: false,
  });
}

export async function logout(): Promise<void> {
  await apiRequest<void>("/auth/logout", {
    method: "POST",
    retryOnUnauthorized: false,
  });
}

export async function logoutAll(): Promise<void> {
  await apiRequest<void>("/auth/logout-all", { method: "POST" });
}

export async function getAuthMe(): Promise<AuthUser> {
  return apiRequest<AuthUser>("/auth/me");
}

export async function getProfile(): Promise<UserProfile> {
  return apiRequest<UserProfile>("/users/me");
}

export async function updateProfile(input: {
  name?: string;
  headline?: string;
  bio?: string;
  avatarUrl?: string;
}): Promise<UserProfile> {
  return apiRequest<UserProfile>("/users/me", {
    method: "PATCH",
    body: input,
  });
}

export async function requestEmailVerification(email: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/email/verify/request", {
    method: "POST",
    body: { email },
    retryOnUnauthorized: false,
  });
}

export async function confirmEmailVerification(token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/email/verify/confirm", {
    method: "POST",
    body: { token },
    retryOnUnauthorized: false,
  });
}

export async function resendEmailVerification(): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/email/verify/resend", {
    method: "POST",
  });
}

export async function forgotPassword(email: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/password/forgot", {
    method: "POST",
    body: { email },
    retryOnUnauthorized: false,
  });
}

export async function resetPassword(input: {
  token: string;
  newPassword: string;
}): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/password/reset", {
    method: "POST",
    body: input,
    retryOnUnauthorized: false,
  });
}

export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/password/change", {
    method: "POST",
    body: input,
  });
}

export async function reauthenticate(password: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/reauth", {
    method: "POST",
    body: { password },
  });
}

export async function listSessions(): Promise<SessionInfo[]> {
  return apiRequest<SessionInfo[]>("/auth/sessions");
}

export async function revokeSession(sessionId: string): Promise<void> {
  await apiRequest<void>(`/auth/sessions/${sessionId}`, { method: "DELETE" });
}

export async function revokeOtherSessions(): Promise<{ revokedCount: number }> {
  return apiRequest<{ revokedCount: number }>("/auth/sessions", {
    method: "DELETE",
  });
}

export async function listLinkedAccounts(): Promise<LinkedProvider[]> {
  return apiRequest<LinkedProvider[]>("/auth/oauth/accounts");
}

export async function beginOAuthLink(
  provider: "google" | "facebook",
  app: "admin" | "client" = "client",
): Promise<{ authorizationUrl: string }> {
  return apiRequest<{ authorizationUrl: string }>(
    `/auth/oauth/${provider}/link?app=${app}`,
    { method: "POST" },
  );
}

export async function unlinkOAuthProvider(
  provider: "google" | "facebook",
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/auth/oauth/accounts/${provider}`, {
    method: "DELETE",
  });
}

export function startOAuthLogin(
  provider: "google" | "facebook",
  app: "admin" | "client" = "client",
): void {
  window.location.assign(getOAuthStartUrl(provider, app));
}

export function providerPath(provider: OAuthProvider): "google" | "facebook" {
  return provider === "GOOGLE" ? "google" : "facebook";
}
