import type { PaginationMeta } from "./client";
import { apiRequest, apiRequestWithMeta } from "./client";
import { withQuery } from "./query";
import type { EnrollmentStatus } from "./enrollments";

export type LearningCourseSummary = {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
};

export type LearningSummaryDto = {
  enrollmentId: string;
  course: LearningCourseSummary;
  status: EnrollmentStatus;
  enrolledAt: string;
  completedAt: string | null;
  lessonsTotal: number;
  lessonsCompleted: number;
  percentComplete: number;
};

export type LessonProgressItem = {
  lessonId: string;
  sectionId: string;
  sectionTitle: string;
  title: string;
  position: number;
  sectionPosition: number;
  isCompleted: boolean;
  completedAt: string | null;
  lastAccessedAt: string | null;
};

export type CourseProgressDto = LearningSummaryDto & {
  courseId: string;
  lessons: LessonProgressItem[];
};

export type ListLearningQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  sort?: string;
  order?: "asc" | "desc";
};

export function listMyLearning(
  query: ListLearningQuery = {},
  signal?: AbortSignal,
): Promise<{ data: LearningSummaryDto[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<LearningSummaryDto[]>(withQuery("/learning/me", query), {
    signal,
  });
}

export function getCourseProgress(
  courseId: string,
  signal?: AbortSignal,
): Promise<CourseProgressDto> {
  return apiRequest<CourseProgressDto>(`/learning/courses/${courseId}/progress`, {
    signal,
  });
}

export function completeLesson(
  courseId: string,
  lessonId: string,
): Promise<CourseProgressDto> {
  return apiRequest<CourseProgressDto>(
    `/learning/courses/${courseId}/lessons/${lessonId}/complete`,
    { method: "POST" },
  );
}

export function uncompleteLesson(
  courseId: string,
  lessonId: string,
): Promise<CourseProgressDto> {
  return apiRequest<CourseProgressDto>(
    `/learning/courses/${courseId}/lessons/${lessonId}/complete`,
    { method: "DELETE" },
  );
}
