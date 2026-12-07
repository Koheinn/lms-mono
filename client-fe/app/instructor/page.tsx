import type { Metadata } from "next";
import { InstructorDashboard } from "@/features/instructor/dashboard-panel";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "Instructor",
};

export default function InstructorHomePage() {
  return (
    <RequireInstructor>
      <InstructorDashboard />
    </RequireInstructor>
  );
}
