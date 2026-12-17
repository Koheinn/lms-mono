import type { PaginationMeta } from "./client";
import { apiRequest, apiRequestWithMeta } from "./client";
import { withQuery } from "./query";
import type { CourseDifficulty, CourseDto, CourseStatus } from "./courses";

export type CourseWriteInput = {
  title: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  thumbnailUrl?: string;
  difficulty?: CourseDifficulty;
  language?: string;
  price?: number;
  kpayAccountHint?: string;
};

export type ListInstructorCoursesQuery = {
  q?: string;
  status?: CourseStatus;
  page?: number;
  pageSize?: number;
  sort?: "updatedAt" | "createdAt" | "title";
  order?: "asc" | "desc";
};

export function listInstructorCourses(
  query: ListInstructorCoursesQuery = {},
  signal?: AbortSignal,
): Promise<{ data: CourseDto[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<CourseDto[]>(withQuery("/instructor/courses", query), {
    signal,
  });
}

export function getInstructorCourse(
  courseId: string,
  signal?: AbortSignal,
): Promise<CourseDto> {
  return apiRequest<CourseDto>(`/instructor/courses/${courseId}`, { signal });
}

export function createInstructorCourse(input: CourseWriteInput): Promise<CourseDto> {
  return apiRequest<CourseDto>("/instructor/courses", {
    method: "POST",
    body: input,
  });
}

export function updateInstructorCourse(
  courseId: string,
  input: Partial<CourseWriteInput>,
): Promise<CourseDto> {
  return apiRequest<CourseDto>(`/instructor/courses/${courseId}`, {
    method: "PATCH",
    body: input,
  });
}

export function submitInstructorCourse(courseId: string): Promise<CourseDto> {
  return apiRequest<CourseDto>(`/instructor/courses/${courseId}/submit`, {
    method: "POST",
  });
}

export function withdrawInstructorCourse(courseId: string): Promise<CourseDto> {
  return apiRequest<CourseDto>(`/instructor/courses/${courseId}/withdraw`, {
    method: "POST",
  });
}

export function unpublishInstructorCourse(courseId: string): Promise<CourseDto> {
  return apiRequest<CourseDto>(`/instructor/courses/${courseId}/unpublish`, {
    method: "POST",
  });
}

export function archiveInstructorCourse(courseId: string): Promise<CourseDto> {
  return apiRequest<CourseDto>(`/instructor/courses/${courseId}/archive`, {
    method: "POST",
  });
}
