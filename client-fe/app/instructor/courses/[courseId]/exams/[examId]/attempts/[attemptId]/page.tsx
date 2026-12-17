import type { Metadata } from "next";
import { AttemptReview } from "@/features/exams/attempt-review";
import { RequireInstructor } from "@/features/instructor/require-instructor";

export const metadata: Metadata = {
  title: "Attempt review",
};

export default function AttemptReviewPage() {
  return (
    <RequireInstructor>
      <AttemptReview />
    </RequireInstructor>
  );
}
