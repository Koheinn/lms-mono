import { apiRequest } from "./client";

export type AdminDashboard = {
  users: {
    total: number;
    active: number;
    suspended: number;
    admins: number;
    instructors: number;
    students: number;
  };
  courses: {
    total: number;
    draft: number;
    pendingReview: number;
    published: number;
    rejected: number;
    archived: number;
  };
  enrollments: {
    total: number;
    active: number;
    completed: number;
    cancelled: number;
  };
  categories: {
    total: number;
    active: number;
  };
  pendingInstructorApplications: number;
};

export type EnrollmentStats = {
  total: number;
  active: number;
  completed: number;
  cancelled: number;
  last30Days: number;
  topCourses: Array<{ courseId: string; title: string; enrollments: number }>;
};

export function getAdminDashboard(signal?: AbortSignal): Promise<AdminDashboard> {
  return apiRequest<AdminDashboard>("/admin/dashboard", { signal });
}

export function getEnrollmentStats(signal?: AbortSignal): Promise<EnrollmentStats> {
  return apiRequest<EnrollmentStats>("/admin/enrollments/stats", { signal });
}
