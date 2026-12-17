import { apiRequest } from "./client";

export type AdminExam = {
  id: string;
  courseId: string;
  title: string;
  durationMinutes: number;
  isPublished: boolean;
  questionCount: number;
  passingScorePercent: number;
  proctorMeetingUrl: string | null;
};

export function listAdminCourseExams(courseId: string, signal?: AbortSignal) {
  return apiRequest<AdminExam[]>(`/admin/courses/${courseId}/exams`, { signal });
}
