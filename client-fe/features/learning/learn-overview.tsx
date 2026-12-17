"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LearnFrame } from "@/features/learning/learn-frame";
import { useLearn } from "@/features/learning/learn-provider";
import { EmptyState, StatusBlock } from "@/features/shared/status-block";
import { clampPercent } from "@/lib/catalog/display";

export function LearnOverview() {
  const { slug, loading, error, curriculum, progress, enrolled, reload } = useLearn();
  const nextLesson = findNextLesson(curriculum?.sections ?? [], progress);

  return (
    <LearnFrame>
      <StatusBlock loading={loading} error={error} onRetry={() => void reload()} loadingLabel="Loading progress…">
        {!curriculum ? null : !enrolled ? (
          <EmptyState title="You are not enrolled in this course">
            <Button className="mt-4" render={<Link href={`/courses/${slug}`} />}>
              View course and enroll
            </Button>
          </EmptyState>
        ) : (
          <div className="space-y-4 rounded-2xl border bg-card p-6 shadow-sm">
            <h2 className="text-2xl font-semibold tracking-tight">{curriculum.course.title}</h2>
            <p className="text-sm text-muted-foreground">
              {progress?.lessonsCompleted ?? 0} of {progress?.lessonsTotal ?? 0} lessons complete
              {" · "}
              {clampPercent(progress?.percentComplete ?? 0)}%
            </p>
            <div className="flex flex-wrap gap-2">
              {nextLesson ? (
                <Button render={<Link href={`/learn/${slug}/lessons/${nextLesson.id}`} />}>
                  {progress && progress.lessonsCompleted > 0 ? "Continue" : "Start"}: {nextLesson.title}
                </Button>
              ) : null}
              <Button variant="outline" render={<Link href={`/learn/${slug}/exams`} />}>
                Exams
              </Button>
            </div>
            {nextLesson ? null : (
              <p className="text-sm text-muted-foreground">
                {progress?.status === "COMPLETED"
                  ? "You completed every lesson in this course."
                  : "This course does not have lessons yet."}
              </p>
            )}
          </div>
        )}
      </StatusBlock>
    </LearnFrame>
  );
}

function findNextLesson(
  sections: { lessons: Array<{ id: string; title: string }> }[],
  progress: { lessons: Array<{ lessonId: string; isCompleted: boolean }> } | null,
) {
  const completed = new Set(
    (progress?.lessons ?? [])
      .filter((lesson) => lesson.isCompleted)
      .map((lesson) => lesson.lessonId),
  );
  for (const section of sections) {
    for (const lesson of section.lessons) {
      if (!completed.has(lesson.id)) return lesson;
    }
  }
  return null;
}
