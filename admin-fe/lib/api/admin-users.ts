import type { UserAccountStatus, UserRole } from "./types";
import { apiRequest, apiRequestWithMeta, type PaginationMeta } from "./client";
import { withQuery } from "./query";

export type AdminLinkedProvider = {
  provider: "GOOGLE" | "FACEBOOK";
  linkedAt: string;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserAccountStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  hasPassword: boolean;
  linkedProviders?: AdminLinkedProvider[];
  enrollmentCount?: number;
  coursesTaughtCount?: number;
  headline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  isFeatured: boolean;
  featuredOrder: number | null;
};

export function listAdminUsers(input?: {
  q?: string;
  role?: UserRole;
  status?: UserAccountStatus;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}): Promise<{ data: AdminUser[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<AdminUser[]>(
    withQuery("/admin/users", {
      q: input?.q,
      role: input?.role,
      status: input?.status,
      page: input?.page,
      pageSize: input?.pageSize,
    }),
    { signal: input?.signal },
  );
}

export function getAdminUser(id: string, signal?: AbortSignal): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/admin/users/${id}`, { signal });
}

export function suspendAdminUser(id: string): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/admin/users/${id}/suspend`, { method: "POST" });
}

export function reactivateAdminUser(id: string): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/admin/users/${id}/reactivate`, { method: "POST" });
}

export function updateFeaturedInstructor(
  id: string,
  input: {
    isFeatured: boolean;
    featuredOrder?: number;
    headline?: string;
    bio?: string;
    avatarUrl?: string;
  },
): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/admin/users/${id}/featured`, {
    method: "PATCH",
    body: input,
  });
}
