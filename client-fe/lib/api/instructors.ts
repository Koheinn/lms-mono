import { apiRequest } from "./client";

export type FeaturedInstructor = {
  id: string;
  name: string;
  headline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  featuredOrder: number | null;
  courseCount: number;
};

export function listFeaturedInstructors(signal?: AbortSignal): Promise<FeaturedInstructor[]> {
  return apiRequest<FeaturedInstructor[]>("/instructors/featured", { signal });
}
