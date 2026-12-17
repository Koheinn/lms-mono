import type { Metadata } from "next";
import { ExamEditor } from "@/features/exams/exam-editor";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "Edit exam",
};

export default function InstructorExamPage() {
  return (
    <RequireInstructor>
      <ExamEditor />
    </RequireInstructor>
  );
}
