import { apiRequest } from "./client";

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
};

export async function getMyInstructorApplication(): Promise<InstructorApplication | null> {
  return apiRequest<InstructorApplication | null>("/instructor-applications/me");
}

export async function submitInstructorApplication(input: {
  qualifications: string;
  experience: string;
  motivation: string;
  specialty: string;
  yearsExperience: number;
  portfolioUrl?: string;
  linkedInUrl?: string;
  phone?: string;
}): Promise<InstructorApplication> {
  return apiRequest<InstructorApplication>("/instructor-applications", {
    method: "POST",
    body: input,
  });
}
