"use client";

import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLearn } from "@/features/learning/learn-provider";
import { StatusBlock } from "@/features/shared/status-block";
import { clampPercent } from "@/lib/catalog/display";
import { cn } from "@/lib/utils";

export function LearnFrame({
  activeLessonId,
  children,
}: {
  activeLessonId?: string;
  children: React.ReactNode;
}) {
  const { slug, loading, error, curriculum, progress, enrolled, reload } = useLearn();
  const percent = clampPercent(progress?.percentComplete ?? 0);
  const completed = new Map(
    (progress?.lessons ?? []).map((lesson) => [lesson.lessonId, lesson.isCompleted]),
  );

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="h-fit space-y-4 rounded-2xl border bg-card p-4 shadow-sm lg:sticky lg:top-24">
        <div>
          <p className="text-xs font-medium tracking-wide text-primary uppercase">Learning</p>
          <h1 className="mt-1 text-lg font-semibold leading-snug">
            {curriculum?.course.title ?? "Course"}
          </h1>
        </div>
        {enrolled && progress ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {progress.lessonsCompleted}/{progress.lessonsTotal} lessons
              </span>
              <span>{percent}%</span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
            </div>
            <Badge variant={progress.status === "COMPLETED" ? "default" : "secondary"}>
              {progress.status === "COMPLETED" ? "Completed" : "In progress"}
            </Badge>
          </div>
        ) : null}
        <StatusBlock loading={loading} error={error} onRetry={() => void reload()} loadingLabel="Loading outline…">
          <nav aria-label="Lessons" className="space-y-4">
            {(curriculum?.sections ?? []).map((section) => (
              <div key={section.id}>
                <p className="text-xs font-semibold text-muted-foreground">{section.title}</p>
                <ul className="mt-2 space-y-1">
                  {section.lessons.map((lesson) => {
                    const active = lesson.id === activeLessonId;
                    const done = completed.get(lesson.id) === true;
                    return (
                      <li key={lesson.id}>
                        <Link
                          href={`/learn/${slug}/lessons/${lesson.id}`}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm",
                            active
                              ? "bg-accent text-accent-foreground"
                              : "hover:bg-accent/70",
                          )}
                        >
                          {done ? (
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                          ) : (
                            <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                          )}
                          <span>{lesson.title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </StatusBlock>
        <Button variant="outline" className="w-full" render={<Link href={`/learn/${slug}/exams`} />}>
          Exams
        </Button>
        <Button variant="outline" className="w-full" render={<Link href={`/courses/${slug}`} />}>
          Course details
        </Button>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
