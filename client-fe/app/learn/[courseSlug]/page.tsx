import type { Metadata } from "next";
import { LearnOverview } from "@/features/learning/learn-overview";

export const metadata: Metadata = {
  title: "Learn",
};

export default function LearnCoursePage() {
  return <LearnOverview />;
}
