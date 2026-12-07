import type { Metadata } from "next";
import { CurriculumBuilder } from "@/features/instructor/curriculum-builder";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "Curriculum",
};

export default function InstructorCurriculumPage() {
  return (
    <RequireInstructor>
      <CurriculumBuilder />
    </RequireInstructor>
  );
}
