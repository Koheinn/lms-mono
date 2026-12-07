"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { LearnFrame } from "@/features/learning/learn-frame";
import { useLearn } from "@/features/learning/learn-provider";
import { LessonBody } from "@/features/learning/lesson-body";
import { StatusBlock } from "@/features/shared/status-block";
import { VerifiedEmailNotice } from "@/features/shared/verified-email-notice";
import { getLesson, type LessonViewDto } from "@/lib/api/curriculum";
import { getErrorMessage } from "@/lib/api/errors";
import { completeLesson, uncompleteLesson } from "@/lib/api/learning";
import { formatDuration, isAbortError, labelize } from "@/lib/catalog/display";
import { useAuth } from "@/features/auth/auth-provider";

export function LessonPlayer() {
  const params = useParams<{ courseSlug: string; lessonId: string }>();
  const lessonId = params.lessonId;
  const { user } = useAuth();
  const { slug, curriculum, enrolled, progress, setProgress, loading, error, reload } = useLearn();
  const [lesson, setLesson] = useState<LessonViewDto | null>(null);
  const [lessonLoading, setLessonLoading] = useState(true);
  const [lessonError, setLessonError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const loadLesson = useCallback(
    async (signal: AbortSignal) => {
      setLessonLoading(true);
      setLessonError(null);
      try {
        const next = await getLesson(slug, lessonId, signal);
        if (signal.aborted) return;
        setLesson(next);
      } catch (err) {
        if (isAbortError(err)) return;
        setLesson(null);
        setLessonError(getErrorMessage(err, "Unable to load this lesson"));
      } finally {
        if (!signal.aborted) setLessonLoading(false);
      }
    },
    [lessonId, slug],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLesson(controller.signal);
    return () => controller.abort();
  }, [loadLesson]);

  useEffect(() => {
    if (lesson) document.title = `${lesson.title} · NovaLearn`;
  }, [lesson]);

  const completed = progress?.lessons.some(
    (item) => item.lessonId === lessonId && item.isCompleted,
  );
  const courseId = curriculum?.course.id;
  const verified = Boolean(user?.emailVerifiedAt);

  async function toggleComplete() {
    if (!courseId) return;
    setActionError(null);
    setPending(true);
    try {
      const next = completed
        ? await uncompleteLesson(courseId, lessonId)
        : await completeLesson(courseId, lessonId);
      setProgress(next);
    } catch (err) {
      setActionError(getErrorMessage(err, "Unable to update progress"));
    } finally {
      setPending(false);
    }
  }

  return (
    <LearnFrame activeLessonId={lessonId}>
      <StatusBlock
        loading={loading || lessonLoading}
        error={error ?? lessonError}
        onRetry={() => {
          void reload();
          const controller = new AbortController();
          void loadLesson(controller.signal);
        }}
        loadingLabel="Loading lesson…"
      >
        {lesson ? (
          <article className="space-y-5 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{labelize(lesson.contentType)}</Badge>
                {lesson.isPreview ? <Badge variant="outline">Preview</Badge> : null}
                {formatDuration(lesson.durationSeconds) ? (
                  <Badge variant="outline">{formatDuration(lesson.durationSeconds)}</Badge>
                ) : null}
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">{lesson.title}</h2>
              {lesson.description ? (
                <p className="text-sm text-muted-foreground">{lesson.description}</p>
              ) : null}
            </div>
            <LessonBody lesson={lesson} />
            {enrolled ? (
              <div className="space-y-3 border-t pt-4">
                <VerifiedEmailNotice />
                {actionError ? <AuthMessage>{actionError}</AuthMessage> : null}
                <Button type="button" disabled={pending || !verified} onClick={() => void toggleComplete()}>
                  {pending
                    ? "Saving…"
                    : completed
                      ? "Mark as incomplete"
                      : "Mark as complete"}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Enroll from the course page to save progress.
              </p>
            )}
          </article>
        ) : null}
      </StatusBlock>
    </LearnFrame>
  );
}
