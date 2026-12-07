import type { Metadata } from "next";
import { CreateCoursePanel } from "@/features/instructor/create-course-panel";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "New course",
};

export default function NewInstructorCoursePage() {
  return (
    <RequireInstructor>
      <CreateCoursePanel />
    </RequireInstructor>
  );
}
