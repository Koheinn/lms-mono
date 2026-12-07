import type { PaginationMeta } from "./client";
import { apiRequest, apiRequestWithMeta } from "./client";
import { withQuery } from "./query";

export type EnrollmentStatus = "ACTIVE" | "COMPLETED" | "CANCELLED";

export type EnrollmentStudent = {
  id: string;
  name: string;
  email?: string;
};

export type EnrollmentCourse = {
  id: string;
  title: string;
  slug: string;
};

export type EnrollmentDto = {
  id: string;
  studentId: string;
  courseId: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  completedAt: string | null;
  createdAt: string;
  student?: EnrollmentStudent;
  course?: EnrollmentCourse;
};

export type ListEnrollmentsQuery = {
  q?: string;
  status?: EnrollmentStatus;
  page?: number;
  pageSize?: number;
  sort?: string;
  order?: "asc" | "desc";
};

export function enrollInCourse(courseId: string): Promise<EnrollmentDto> {
  return apiRequest<EnrollmentDto>(`/courses/${courseId}/enroll`, { method: "POST" });
}

export function listMyEnrollments(
  query: ListEnrollmentsQuery = {},
  signal?: AbortSignal,
): Promise<{ data: EnrollmentDto[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<EnrollmentDto[]>(withQuery("/enrollments/me", query), {
    signal,
  });
}

export function listInstructorEnrollments(
  courseId: string,
  query: ListEnrollmentsQuery = {},
  signal?: AbortSignal,
): Promise<{ data: EnrollmentDto[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<EnrollmentDto[]>(
    withQuery(`/instructor/courses/${courseId}/enrollments`, query),
    { signal },
  );
}
