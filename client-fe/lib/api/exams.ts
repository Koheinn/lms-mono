import { apiRequest } from "./client";

export type ExamQuestionType = "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
export type ExamAttemptStatus = "IN_PROGRESS" | "SUBMITTED" | "INVALIDATED";
export type ProctorEventType =
  | "FOCUS_LOSS"
  | "TAB_SWITCH"
  | "FULLSCREEN_EXIT"
  | "COPY_PASTE"
  | "RIGHT_CLICK"
  | "HEARTBEAT"
  | "MEETING_JOINED"
  | "OTHER";

export type ExamQuestion = {
  id: string;
  type: ExamQuestionType;
  prompt: string;
  options: string[] | null;
  correctAnswer?: string | boolean | null;
  points: number;
  position: number;
};

export type InstructorExam = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  opensAt: string | null;
  closesAt: string | null;
  proctorMeetingUrl: string | null;
  shuffleQuestions: boolean;
  oneQuestionAtATime: boolean;
  requireFullscreen: boolean;
  maxFocusLosses: number;
  maxAttempts: number;
  passingScorePercent: number;
  isPublished: boolean;
  questionCount: number;
  questions?: ExamQuestion[];
  createdAt: string;
  updatedAt: string;
};

export type ExamWriteInput = {
  title: string;
  description?: string | null;
  durationMinutes: number;
  opensAt?: string | null;
  closesAt?: string | null;
  proctorMeetingUrl?: string | null;
  shuffleQuestions?: boolean;
  oneQuestionAtATime?: boolean;
  requireFullscreen?: boolean;
  maxFocusLosses?: number;
  maxAttempts?: number;
  passingScorePercent?: number;
  isPublished?: boolean;
};

export type StudentExam = {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  opensAt: string | null;
  closesAt: string | null;
  proctorMeetingUrl: string | null;
  oneQuestionAtATime: boolean;
  requireFullscreen: boolean;
  maxFocusLosses: number;
  maxAttempts: number;
  passingScorePercent: number;
  questionCount: number;
  attemptsUsed: number;
  inProgressAttemptId: string | null;
  bestScorePercent: number | null;
};

export type AttemptQuestion = {
  id: string;
  type: ExamQuestionType;
  prompt: string;
  options: string[] | null;
  points: number;
  position: number;
  response: string | boolean | null;
  isCorrect?: boolean | null;
  pointsEarned?: number | null;
  correctAnswer?: string | boolean | null;
};

export type ProctorEventRecord = {
  id: string;
  type: ProctorEventType;
  metadata: unknown;
  createdAt: string;
};

export type ExamAttempt = {
  id: string;
  examId: string;
  studentId: string;
  status: ExamAttemptStatus;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  scorePercent: number | null;
  passed: boolean | null;
  focusLossCount: number;
  tabSwitchCount: number;
  fullscreenExitCount: number;
  examTitle: string;
  proctorMeetingUrl: string | null;
  oneQuestionAtATime: boolean;
  requireFullscreen: boolean;
  maxFocusLosses: number;
  passingScorePercent: number;
  questions: AttemptQuestion[];
  events?: ProctorEventRecord[];
};

export type AttemptSummary = {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  status: ExamAttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  expiresAt: string;
  scorePercent: number | null;
  focusLossCount: number;
  tabSwitchCount: number;
  fullscreenExitCount: number;
  eventCount: number;
};

export type ProctorEventResult = {
  id: string;
  status: ExamAttemptStatus;
  focusLossCount: number;
  tabSwitchCount: number;
  fullscreenExitCount: number;
  invalidated: boolean;
};

export function listInstructorExams(courseId: string, signal?: AbortSignal) {
  return apiRequest<InstructorExam[]>(`/instructor/courses/${courseId}/exams`, { signal });
}

export function createInstructorExam(courseId: string, input: ExamWriteInput) {
  return apiRequest<InstructorExam>(`/instructor/courses/${courseId}/exams`, {
    method: "POST",
    body: input,
  });
}

export function getInstructorExam(examId: string, signal?: AbortSignal) {
  return apiRequest<InstructorExam>(`/instructor/exams/${examId}`, { signal });
}

export function updateInstructorExam(examId: string, input: Partial<ExamWriteInput>) {
  return apiRequest<InstructorExam>(`/instructor/exams/${examId}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteInstructorExam(examId: string) {
  return apiRequest<void>(`/instructor/exams/${examId}`, { method: "DELETE" });
}

export function addExamQuestion(
  examId: string,
  input: {
    type: ExamQuestionType;
    prompt: string;
    options?: string[];
    correctAnswer: string | boolean;
    points?: number;
  },
) {
  return apiRequest<ExamQuestion>(`/instructor/exams/${examId}/questions`, {
    method: "POST",
    body: input,
  });
}

export function deleteExamQuestion(examId: string, questionId: string) {
  return apiRequest<void>(`/instructor/exams/${examId}/questions/${questionId}`, {
    method: "DELETE",
  });
}

export function reorderExamQuestions(examId: string, questionIds: string[]) {
  return apiRequest<InstructorExam>(`/instructor/exams/${examId}/questions/reorder`, {
    method: "POST",
    body: { questionIds },
  });
}

export function listExamAttempts(examId: string, signal?: AbortSignal) {
  return apiRequest<AttemptSummary[]>(`/instructor/exams/${examId}/attempts`, { signal });
}

export function getInstructorAttempt(examId: string, attemptId: string, signal?: AbortSignal) {
  return apiRequest<ExamAttempt>(`/instructor/exams/${examId}/attempts/${attemptId}`, { signal });
}

export function listCourseExams(courseId: string, signal?: AbortSignal) {
  return apiRequest<StudentExam[]>(`/courses/${courseId}/exams`, { signal });
}

export function startExamAttempt(examId: string) {
  return apiRequest<ExamAttempt>(`/exams/${examId}/attempts/start`, { method: "POST" });
}

export function getExamAttempt(attemptId: string, signal?: AbortSignal) {
  return apiRequest<ExamAttempt>(`/exams/attempts/${attemptId}`, { signal });
}

export function saveExamAnswer(
  attemptId: string,
  input: { questionId: string; response: string | boolean },
) {
  return apiRequest<{ saved: true }>(`/exams/attempts/${attemptId}/answers`, {
    method: "PUT",
    body: input,
  });
}

export function submitExamAttempt(attemptId: string) {
  return apiRequest<ExamAttempt>(`/exams/attempts/${attemptId}/submit`, { method: "POST" });
}

export function recordProctorEvent(
  attemptId: string,
  input: { type: ProctorEventType; metadata?: Record<string, unknown> },
) {
  return apiRequest<ProctorEventResult>(`/exams/attempts/${attemptId}/proctor-events`, {
    method: "POST",
    body: input,
  });
}
