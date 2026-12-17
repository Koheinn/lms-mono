export type UserRole = "ADMIN" | "INSTRUCTOR" | "STUDENT";
export type UserAccountStatus = "ACTIVE" | "SUSPENDED";
export type OAuthProvider = "GOOGLE" | "FACEBOOK";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserAccountStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
};

export type LinkedProvider = {
  provider: OAuthProvider;
  linkedAt: string;
};

export type UserProfile = AuthUser & {
  hasPassword: boolean;
  linkedProviders: LinkedProvider[];
  headline: string | null;
  bio: string | null;
  avatarUrl: string | null;
};

export type SessionInfo = {
  id: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; message: string }>;
  };
};

export type ApiSuccess<T> = {
  data: T;
  meta: unknown;
};
