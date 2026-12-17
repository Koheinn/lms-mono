import type { Metadata } from "next";
import { ExamList } from "@/features/exams/exam-list";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "Exams",
};

export default function InstructorExamsPage() {
  return (
    <RequireInstructor>
      <ExamList />
    </RequireInstructor>
  );
}
