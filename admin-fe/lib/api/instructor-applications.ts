import { apiRequest, apiRequestWithMeta, type PaginationMeta } from "./client";

export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

export type InstructorApplication = {
  id: string;
  userId: string;
  qualifications: string;
  experience: string;
  motivation: string;
  specialty: string;
  yearsExperience: number;
  portfolioUrl: string | null;
  linkedInUrl: string | null;
  phone: string | null;
  status: ApplicationStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
  applicant?: {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "INSTRUCTOR" | "STUDENT";
  };
};

export async function listInstructorApplications(input?: {
  status?: ApplicationStatus;
  page?: number;
  pageSize?: number;
}): Promise<{ data: InstructorApplication[]; meta: PaginationMeta | null }> {
  const params = new URLSearchParams();
  if (input?.status) params.set("status", input.status);
  if (input?.page) params.set("page", String(input.page));
  if (input?.pageSize) params.set("pageSize", String(input.pageSize));
  const query = params.toString();
  return apiRequestWithMeta<InstructorApplication[]>(
    `/admin/instructor-applications${query ? `?${query}` : ""}`,
  );
}

export async function getInstructorApplication(
  id: string,
): Promise<InstructorApplication> {
  return apiRequest<InstructorApplication>(
    `/admin/instructor-applications/${id}`,
  );
}

export async function approveInstructorApplication(
  id: string,
): Promise<InstructorApplication> {
  return apiRequest<InstructorApplication>(
    `/admin/instructor-applications/${id}/approve`,
    { method: "POST" },
  );
}

export async function rejectInstructorApplication(
  id: string,
  reviewNotes?: string,
): Promise<InstructorApplication> {
  return apiRequest<InstructorApplication>(
    `/admin/instructor-applications/${id}/reject`,
    {
      method: "POST",
      body: reviewNotes ? { reviewNotes } : {},
    },
  );
}
