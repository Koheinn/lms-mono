import type { Metadata } from "next";
import { ExamRunner } from "@/features/exams/exam-runner";

export const metadata: Metadata = {
  title: "Exam",
};

export default function ExamAttemptPage() {
  return <ExamRunner />;
}
