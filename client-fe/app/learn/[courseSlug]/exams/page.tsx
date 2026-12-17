import type { Metadata } from "next";
import { CourseExams } from "@/features/exams/course-exams";

export const metadata: Metadata = {
  title: "Exams",
};

export default function LearnExamsPage() {
  return <CourseExams />;
}
