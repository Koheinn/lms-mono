import type { Metadata } from "next";
import { InstructorCourseList } from "@/features/instructor/course-list-panel";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "My courses",
};

export default function InstructorCoursesPage() {
  return (
    <RequireInstructor>
      <InstructorCourseList />
    </RequireInstructor>
  );
}
