import { apiRequest } from "./client";

export type LessonContentType = "VIDEO" | "ARTICLE" | "RESOURCE";

export type LessonViewDto = {
  id: string;
  sectionId: string;
  title: string;
  description: string | null;
  contentType: LessonContentType;
  durationSeconds: number | null;
  position: number;
  isPreview: boolean;
  locked: boolean;
  contentUrl: string | null;
  contentBody: string | null;
};

export type SectionViewDto = {
  id: string;
  title: string;
  description: string | null;
  position: number;
  lessons: LessonViewDto[];
};

export type CurriculumDto = {
  course: {
    id: string;
    title: string;
    slug: string;
    status: string;
  };
  sections: SectionViewDto[];
};

export type SectionRecord = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  position: number;
};

export type LessonRecord = {
  id: string;
  sectionId: string;
  title: string;
  description: string | null;
  contentType: LessonContentType;
  contentUrl: string | null;
  contentBody: string | null;
  durationSeconds: number | null;
  isPreview: boolean;
  position: number;
};

export type LessonWriteInput = {
  title: string;
  description?: string;
  contentType: LessonContentType;
  contentUrl?: string;
  contentBody?: string;
  durationSeconds?: number;
  isPreview?: boolean;
};

export function getCurriculum(slug: string, signal?: AbortSignal): Promise<CurriculumDto> {
  return apiRequest<CurriculumDto>(`/courses/${encodeURIComponent(slug)}/curriculum`, {
    signal,
  });
}

export function getLesson(
  slug: string,
  lessonId: string,
  signal?: AbortSignal,
): Promise<LessonViewDto> {
  return apiRequest<LessonViewDto>(
    `/courses/${encodeURIComponent(slug)}/lessons/${lessonId}`,
    { signal },
  );
}

export function createSection(
  courseId: string,
  input: { title: string; description?: string },
): Promise<SectionRecord> {
  return apiRequest<SectionRecord>(`/instructor/courses/${courseId}/sections`, {
    method: "POST",
    body: input,
  });
}

export function updateSection(
  courseId: string,
  sectionId: string,
  input: { title?: string; description?: string },
): Promise<SectionRecord> {
  return apiRequest<SectionRecord>(
    `/instructor/courses/${courseId}/sections/${sectionId}`,
    { method: "PATCH", body: input },
  );
}

export function deleteSection(
  courseId: string,
  sectionId: string,
): Promise<{ id: string; deleted: true }> {
  return apiRequest(`/instructor/courses/${courseId}/sections/${sectionId}`, {
    method: "DELETE",
  });
}

export function reorderSections(
  courseId: string,
  orderedIds: string[],
): Promise<{ courseId: string; orderedIds: string[] }> {
  return apiRequest(`/instructor/courses/${courseId}/sections/reorder`, {
    method: "POST",
    body: { orderedIds },
  });
}

export function createLesson(
  courseId: string,
  sectionId: string,
  input: LessonWriteInput,
): Promise<LessonRecord> {
  return apiRequest<LessonRecord>(
    `/instructor/courses/${courseId}/sections/${sectionId}/lessons`,
    { method: "POST", body: input },
  );
}

export function updateLesson(
  courseId: string,
  lessonId: string,
  input: Partial<LessonWriteInput>,
): Promise<LessonRecord> {
  return apiRequest<LessonRecord>(`/instructor/courses/${courseId}/lessons/${lessonId}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteLesson(
  courseId: string,
  lessonId: string,
): Promise<{ id: string; deleted: true }> {
  return apiRequest(`/instructor/courses/${courseId}/lessons/${lessonId}`, {
    method: "DELETE",
  });
}

export function reorderLessons(
  courseId: string,
  sectionId: string,
  orderedIds: string[],
): Promise<{ sectionId: string; orderedIds: string[] }> {
  return apiRequest(
    `/instructor/courses/${courseId}/sections/${sectionId}/lessons/reorder`,
    { method: "POST", body: { orderedIds } },
  );
}
