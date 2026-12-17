import type { PaginationMeta } from "./client";
import { apiRequest, apiRequestWithMeta } from "./client";
import { withQuery } from "./query";

export type CourseDifficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export type CourseStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "PUBLISHED"
  | "REJECTED"
  | "ARCHIVED";

export type CourseCategorySummary = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
};

export type CourseInstructorSummary = {
  id: string;
  name: string;
};

export type CourseDto = {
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
  category: CourseCategorySummary;
  instructor: CourseInstructorSummary;
  sectionCount: number;
  lessonCount: number;
  enrollmentCount: number;
};

export type ListPublishedCoursesQuery = {
  q?: string;
  categoryId?: string;
  difficulty?: CourseDifficulty;
  page?: number;
  pageSize?: number;
  sort?: "publishedAt" | "title" | "createdAt";
  order?: "asc" | "desc";
};

export function listPublishedCourses(
  query: ListPublishedCoursesQuery = {},
  signal?: AbortSignal,
): Promise<{ data: CourseDto[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<CourseDto[]>(withQuery("/courses", query), { signal });
}

export function getPublishedCourse(
  slug: string,
  signal?: AbortSignal,
): Promise<CourseDto> {
  return apiRequest<CourseDto>(`/courses/${encodeURIComponent(slug)}`, { signal });
}
