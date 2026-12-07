import type { Metadata } from "next";
import { InstructorEnrollments } from "@/features/instructor/enrollments-panel";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "Enrollments",
};

export default function InstructorEnrollmentsPage() {
  return (
    <RequireInstructor>
      <InstructorEnrollments />
    </RequireInstructor>
  );
}
