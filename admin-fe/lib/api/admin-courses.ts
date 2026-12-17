import { apiRequest, apiRequestWithMeta, type PaginationMeta } from "./client";
import { withQuery } from "./query";

export const COURSE_STATUSES = [
  "DRAFT",
  "PENDING_REVIEW",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
] as const;

export type CourseStatus = (typeof COURSE_STATUSES)[number];
export type CourseStatusFilter = CourseStatus | "ALL";
export type CourseDifficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export type AdminCourse = {
  id: string;
  instructorId: string;
  categoryId: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  thumbnailUrl: string | null;
  price: string;
  kpayAccountHint: string | null;
  effectiveKpayHint: string | null;
  difficulty: CourseDifficulty;
  language: string;
  status: CourseStatus;
  rejectionReason?: string | null;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
  };
  instructor: {
    id: string;
    name: string;
  };
  sectionCount: number;
  lessonCount: number;
  enrollmentCount: number;
};

export function parseCourseStatusFilter(value: string | undefined): CourseStatusFilter {
  if (value === "ALL") return "ALL";
  if (value && (COURSE_STATUSES as readonly string[]).includes(value)) {
    return value as CourseStatus;
  }
  return "PENDING_REVIEW";
}

export function listAdminCourses(input?: {
  status?: CourseStatus;
  q?: string;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}): Promise<{ data: AdminCourse[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<AdminCourse[]>(
    withQuery("/admin/courses", {
      status: input?.status,
      q: input?.q,
      page: input?.page,
      pageSize: input?.pageSize,
    }),
    { signal: input?.signal },
  );
}

export function getAdminCourse(id: string, signal?: AbortSignal): Promise<AdminCourse> {
  return apiRequest<AdminCourse>(`/admin/courses/${id}`, { signal });
}

export function approveAdminCourse(id: string): Promise<AdminCourse> {
  return apiRequest<AdminCourse>(`/admin/courses/${id}/approve`, { method: "POST" });
}

export function rejectAdminCourse(
  id: string,
  rejectionReason: string,
): Promise<AdminCourse> {
  return apiRequest<AdminCourse>(`/admin/courses/${id}/reject`, {
    method: "POST",
    body: { rejectionReason },
  });
}

export function archiveAdminCourse(id: string): Promise<AdminCourse> {
  return apiRequest<AdminCourse>(`/admin/courses/${id}/archive`, { method: "POST" });
}
