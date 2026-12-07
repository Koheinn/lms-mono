"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LessonBody } from "@/features/learning/lesson-body";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import { getLesson, type LessonViewDto } from "@/lib/api/curriculum";
import { getErrorMessage } from "@/lib/api/errors";
import { formatDuration, isAbortError, labelize } from "@/lib/catalog/display";

export function LessonPreview() {
  const params = useParams<{ slug: string; lessonId: string }>();
  const { slug, lessonId } = params;
  const [lesson, setLesson] = useState<LessonViewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const next = await getLesson(slug, lessonId, signal);
        if (signal.aborted) return;
        setLesson(next);
      } catch (err) {
        if (isAbortError(err)) return;
        setLesson(null);
        setError(getErrorMessage(err, "Unable to load this lesson"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [lessonId, slug],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (lesson) document.title = `${lesson.title} · NovaLearn`;
  }, [lesson]);

  const duration = formatDuration(lesson?.durationSeconds);

  return (
    <PageShell
      title={lesson?.title ?? "Lesson"}
      description={lesson?.description ?? undefined}
      width="3xl"
      actions={
        <Button variant="outline" render={<Link href={`/courses/${slug}`} />}>
          Back to course
        </Button>
      }
    >
      <StatusBlock
        loading={loading}
        error={error}
        onRetry={() => {
          const controller = new AbortController();
          void load(controller.signal);
        }}
        loadingLabel="Loading lesson…"
      >
        {lesson ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{labelize(lesson.contentType)}</Badge>
              {lesson.isPreview ? <Badge variant="outline">Preview</Badge> : null}
              {duration ? <Badge variant="outline">{duration}</Badge> : null}
            </div>
            <LessonBody lesson={lesson} />
            {lesson.locked ? (
              <Button render={<Link href={`/courses/${slug}`} />}>View enrollment options</Button>
            ) : null}
          </div>
        ) : null}
      </StatusBlock>
    </PageShell>
  );
}
