"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LearnFrame } from "@/features/learning/learn-frame";
import { useLearn } from "@/features/learning/learn-provider";
import { EmptyState, StatusBlock } from "@/features/shared/status-block";
import { listCourseExams, startExamAttempt, type StudentExam } from "@/lib/api/exams";
import { getErrorMessage } from "@/lib/api/errors";
import { isAbortError } from "@/lib/catalog/display";

export function CourseExams() {
  const router = useRouter();
  const { curriculum, enrolled, loading, error, reload } = useLearn();
  const courseId = curriculum?.course.id;
  const [exams, setExams] = useState<StudentExam[]>([]);
  const [examError, setExamError] = useState<string | null>(null);
  const [examLoading, setExamLoading] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const loadExams = useCallback(
    async (signal?: AbortSignal) => {
      if (!courseId || !enrolled) return;
      setExamLoading(true);
      setExamError(null);
      try {
        const rows = await listCourseExams(courseId, signal);
        if (!signal?.aborted) setExams(rows);
      } catch (err) {
        if (isAbortError(err)) return;
        setExamError(getErrorMessage(err, "Unable to load exams"));
      } finally {
        if (!signal?.aborted) setExamLoading(false);
      }
    },
    [courseId, enrolled],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadExams(controller.signal);
    return () => controller.abort();
  }, [loadExams]);

  async function onStart(exam: StudentExam) {
    setPendingId(exam.id);
    setExamError(null);
    try {
      const attempt = exam.inProgressAttemptId
        ? { id: exam.inProgressAttemptId }
        : await startExamAttempt(exam.id);
      router.push(`/exams/attempts/${attempt.id}`);
    } catch (err) {
      setExamError(getErrorMessage(err, "Unable to start this exam"));
      setPendingId(null);
    }
  }

  return (
    <LearnFrame>
      <StatusBlock
        loading={loading || examLoading}
        error={error ?? examError}
        onRetry={() => {
          void reload();
          void loadExams();
        }}
        loadingLabel="Loading exams…"
      >
        {!enrolled ? (
          <EmptyState title="Enroll before taking exams" />
        ) : exams.length === 0 ? (
          <EmptyState title="No published exams" />
        ) : (
          <div className="space-y-3">
            {exams.map((exam) => (
              <div key={exam.id} className="rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-lg font-semibold">{exam.title}</h2>
                {exam.description ? (
                  <p className="mt-1 text-sm text-muted-foreground">{exam.description}</p>
                ) : null}
                <p className="mt-2 text-sm text-muted-foreground">
                  {exam.durationMinutes} minutes · {exam.questionCount} questions · {exam.attemptsUsed}/
                  {exam.maxAttempts} attempts
                  {exam.bestScorePercent != null ? ` · best ${exam.bestScorePercent}%` : ""}
                </p>
                <Button className="mt-4" disabled={pendingId === exam.id} onClick={() => void onStart(exam)}>
                  {pendingId === exam.id
                    ? "Opening…"
                    : exam.inProgressAttemptId
                      ? "Resume attempt"
                      : "Start exam"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </StatusBlock>
    </LearnFrame>
  );
}
