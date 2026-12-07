import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/require-auth";
import { MyCoursesPanel } from "@/features/learning/my-courses-panel";

export const metadata: Metadata = {
  title: "My courses",
};

export default function MyCoursesPage() {
  return (
    <RequireAuth>
      <MyCoursesPanel />
    </RequireAuth>
  );
}
