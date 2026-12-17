"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import { getInstructorAttempt, type ExamAttempt } from "@/lib/api/exams";
import { getErrorMessage } from "@/lib/api/errors";
import { isAbortError, isSafeHttpUrl } from "@/lib/catalog/display";

export function AttemptReview() {
  const params = useParams<{ courseId: string; examId: string; attemptId: string }>();
  const { courseId, examId, attemptId } = params;
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const next = await getInstructorAttempt(examId, attemptId, signal);
        if (!signal?.aborted) setAttempt(next);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load this attempt"));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [examId, attemptId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const meeting =
    attempt?.proctorMeetingUrl && isSafeHttpUrl(attempt.proctorMeetingUrl)
      ? attempt.proctorMeetingUrl
      : null;

  return (
    <PageShell
      title={attempt?.examTitle ?? "Attempt"}
      description="Score, saved answers, and proctor events."
      actions={
        <Button variant="outline" render={<Link href={`/instructor/courses/${courseId}/exams/${examId}`} />}>
          Back to exam
        </Button>
      }
    >
      <InstructorNav courseId={courseId} />
      <StatusBlock loading={loading} error={error} onRetry={() => void load()} loadingLabel="Loading attempt…">
        {attempt ? (
          <div className="space-y-6">
            {meeting ? (
              <a className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" href={meeting} target="_blank" rel="noreferrer">
                Join proctor meeting
              </a>
            ) : null}
            <p className="text-sm text-muted-foreground">
              {attempt.status.toLowerCase()}
              {attempt.scorePercent != null ? ` · ${attempt.scorePercent}%` : ""}
              {attempt.passed != null ? ` · ${attempt.passed ? "passed" : "not passed"}` : ""}
              {" · "}focus {attempt.focusLossCount} · tab {attempt.tabSwitchCount} · fullscreen exits {attempt.fullscreenExitCount}
            </p>
            <section className="space-y-3">
              {attempt.questions.map((question, index) => (
                <div key={question.id} className="rounded-xl border p-4 text-sm">
                  <p className="font-medium">{index + 1}. {question.prompt}</p>
                  <p className="mt-2">Response: {formatValue(question.response)}</p>
                  <p>Key: {formatValue(question.correctAnswer ?? null)}</p>
                  <p className="text-muted-foreground">
                    {question.isCorrect == null ? "Not graded" : question.isCorrect ? "Correct" : "Incorrect"}
                    {question.pointsEarned != null ? ` · ${question.pointsEarned} pts` : ""}
                  </p>
                </div>
              ))}
            </section>
            <section className="space-y-2">
              <h2 className="text-lg font-semibold">Proctor events</h2>
              {(attempt.events ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No events recorded.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {(attempt.events ?? []).map((event) => (
                    <li key={event.id} className="rounded-lg border px-3 py-2">
                      <span className="font-medium">{event.type}</span>
                      <span className="text-muted-foreground"> · {new Date(event.createdAt).toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}
      </StatusBlock>
    </PageShell>
  );
}

function formatValue(value: string | boolean | null | undefined): string {
  if (value == null) return "—";
  if (typeof value === "boolean") return value ? "True" : "False";
  return value;
}
