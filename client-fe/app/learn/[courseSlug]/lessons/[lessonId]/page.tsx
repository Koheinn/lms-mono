import type { Metadata } from "next";
import { LessonPlayer } from "@/features/learning/lesson-player";

export const metadata: Metadata = {
  title: "Lesson",
};

export default function LearnLessonPage() {
  return <LessonPlayer />;
}
