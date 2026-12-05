import type { Metadata } from "next";
import { InstructorApplyPanel } from "@/features/instructor-applications/apply-panel";
import { RequireAuth } from "@/features/auth/require-auth";

export const metadata: Metadata = {
  title: "Become an instructor",
};

export default function InstructorApplyPage() {
  return (
    <RequireAuth>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-6 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Instructor application
          </h1>
          <p className="text-sm text-muted-foreground">
            Apply for instructor access. Administrators review every submission.
          </p>
        </div>
        <InstructorApplyPanel />
      </div>
    </RequireAuth>
  );
}
