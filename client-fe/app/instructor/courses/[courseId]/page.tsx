import type { Metadata } from "next";
import { CourseEditor } from "@/features/instructor/course-editor";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "Edit course",
};

export default function EditInstructorCoursePage() {
  return (
    <RequireInstructor>
      <CourseEditor />
    </RequireInstructor>
  );
}
