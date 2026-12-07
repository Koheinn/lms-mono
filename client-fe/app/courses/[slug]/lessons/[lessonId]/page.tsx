import type { Metadata } from "next";
import { LessonPreview } from "@/features/catalog/lesson-preview";

export const metadata: Metadata = {
  title: "Lesson",
};

export default function PublicLessonPage() {
  return <LessonPreview />;
}
