"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RequireAuth } from "@/features/auth/require-auth";
import { AuthMessage } from "@/features/auth/components/auth-message";
import {
  getExamAttempt,
  recordProctorEvent,
  saveExamAnswer,
  submitExamAttempt,
  type ExamAttempt,
  type ProctorEventType,
} from "@/lib/api/exams";
import { getErrorMessage } from "@/lib/api/errors";
import { isSafeHttpUrl } from "@/lib/catalog/display";

export function ExamRunner() {
  return (
    <RequireAuth>
      <Runner />
    </RequireAuth>
  );
}

function Runner() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = params.attemptId;
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [responses, setResponses] = useState<Record<string, string | boolean>>({});
  const joinedMeeting = useRef(false);
  const autoSubmitted = useRef(false);
  const lastEvent = useRef<Record<string, number>>({});
  const attemptRef = useRef<ExamAttempt | null>(null);

  useEffect(() => {
    attemptRef.current = attempt;
  }, [attempt]);

  const report = useCallback(async (type: ProctorEventType) => {
    const current = attemptRef.current;
    if (!current || current.status !== "IN_PROGRESS") return;
    const stamp = Date.now();
    if (stamp - (lastEvent.current[type] ?? 0) < 800) return;
    lastEvent.current[type] = stamp;
    try {
      const result = await recordProctorEvent(current.id, { type });
      setAttempt((prev) =>
        prev
          ? {
              ...prev,
              status: result.status,
              focusLossCount: result.focusLossCount,
              tabSwitchCount: result.tabSwitchCount,
              fullscreenExitCount: result.fullscreenExitCount,
            }
          : prev,
      );
    } catch {
      // A missed heartbeat should not block the attempt UI.
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void getExamAttempt(attemptId, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setAttempt(next);
        const saved: Record<string, string | boolean> = {};
        for (const question of next.questions) {
          if (question.response != null) saved[question.id] = question.response;
        }
        setResponses(saved);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, "Unable to load this attempt"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attemptId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!attempt || attempt.status !== "IN_PROGRESS") return;
    const onBlur = () => void report("FOCUS_LOSS");
    const onVisibility = () => {
      if (document.hidden) void report("TAB_SWITCH");
    };
    const onFullscreen = () => {
      if (attempt.requireFullscreen && !document.fullscreenElement) {
        void report("FULLSCREEN_EXIT");
      }
    };
    const onCopy = (event: Event) => {
      event.preventDefault();
      void report("COPY_PASTE");
    };
    const onContext = (event: Event) => {
      event.preventDefault();
      void report("RIGHT_CLICK");
    };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onCopy);
    document.addEventListener("contextmenu", onContext);
    const heartbeat = window.setInterval(() => void report("HEARTBEAT"), 45_000);
    if (attempt.requireFullscreen) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    }
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onCopy);
      document.removeEventListener("contextmenu", onContext);
      window.clearInterval(heartbeat);
    };
  }, [attempt, report]);

  async function persist(questionId: string, response: string | boolean) {
    if (!attempt || attempt.status !== "IN_PROGRESS") return;
    await saveExamAnswer(attempt.id, { questionId, response });
  }

  async function onSubmit() {
    if (!attempt) return;
    setPending(true);
    setError(null);
    try {
      const question = attempt.questions[index];
      if (question && responses[question.id] != null) {
        await persist(question.id, responses[question.id] as string | boolean);
      }
      const next = await submitExamAttempt(attempt.id);
      setAttempt(next);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to submit this attempt"));
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    if (!attempt || attempt.status !== "IN_PROGRESS" || autoSubmitted.current) return;
    if (new Date(attempt.expiresAt).getTime() > now) return;
    autoSubmitted.current = true;
    void onSubmit();
  }, [now, attempt]);

  if (loading) {
    return <p className="mx-auto max-w-3xl px-4 py-10 text-sm text-muted-foreground">Loading exam…</p>;
  }
  if (!attempt) {
    return <p className="mx-auto max-w-3xl px-4 py-10 text-sm">{error ?? "Attempt not found."}</p>;
  }

  const meeting = attempt.proctorMeetingUrl && isSafeHttpUrl(attempt.proctorMeetingUrl)
    ? attempt.proctorMeetingUrl
    : null;
  const remaining = Math.max(0, new Date(attempt.expiresAt).getTime() - now);
  const questions = attempt.oneQuestionAtATime
    ? attempt.questions.slice(index, index + 1)
    : attempt.questions;
  const locked = attempt.status !== "IN_PROGRESS";

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-wide text-primary uppercase">Exam</p>
            <h1 className="text-2xl font-semibold">{attempt.examTitle}</h1>
          </div>
          <p className="text-lg font-semibold tabular-nums">{formatRemaining(remaining)}</p>
        </div>
        {meeting ? (
          <a
            className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            href={meeting}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              if (joinedMeeting.current) return;
              joinedMeeting.current = true;
              void report("MEETING_JOINED");
            }}
          >
            Join proctor meeting
          </a>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No proctor meeting link was provided.</p>
        )}
        <p className="mt-3 text-sm text-muted-foreground">
          Focus losses {attempt.focusLossCount}/{attempt.maxFocusLosses}. Leaving this page can invalidate the attempt.
        </p>
        {attempt.requireFullscreen ? (
          <Button
            className="mt-3"
            variant="outline"
            type="button"
            onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
          >
            Enter fullscreen
          </Button>
        ) : null}
      </div>

      {error ? <AuthMessage>{error}</AuthMessage> : null}
      {attempt.status === "INVALIDATED" ? (
        <AuthMessage>This attempt was invalidated after too many focus losses.</AuthMessage>
      ) : null}
      {attempt.status === "SUBMITTED" ? (
        <AuthMessage tone="success">
          Submitted. Score: {attempt.scorePercent ?? 0}%{" "}
          {attempt.passed == null ? "" : attempt.passed ? "(passed)" : "(not passed)"}
        </AuthMessage>
      ) : null}

      {questions.map((question) => (
        <div key={question.id} className="space-y-3 rounded-2xl border bg-card p-5 shadow-sm">
          <p className="font-medium">{question.prompt}</p>
          {question.type === "MULTIPLE_CHOICE" ? (
            <div className="space-y-2">
              {(question.options ?? []).map((option) => (
                <label key={option} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={question.id}
                    checked={responses[question.id] === option}
                    disabled={locked}
                    onChange={() => {
                      setResponses((current) => ({ ...current, [question.id]: option }));
                      void persist(question.id, option);
                    }}
                  />
                  {option}
                </label>
              ))}
            </div>
          ) : null}
          {question.type === "TRUE_FALSE" ? (
            <div className="flex gap-2">
              {[true, false].map((value) => (
                <Button
                  key={String(value)}
                  type="button"
                  variant={responses[question.id] === value ? "default" : "outline"}
                  disabled={locked}
                  onClick={() => {
                    setResponses((current) => ({ ...current, [question.id]: value }));
                    void persist(question.id, value);
                  }}
                >
                  {value ? "True" : "False"}
                </Button>
              ))}
            </div>
          ) : null}
          {question.type === "SHORT_ANSWER" ? (
            <Textarea
              value={typeof responses[question.id] === "string" ? String(responses[question.id]) : ""}
              disabled={locked}
              onChange={(event) =>
                setResponses((current) => ({ ...current, [question.id]: event.target.value }))
              }
              onBlur={(event) => {
                if (event.target.value.trim()) void persist(question.id, event.target.value);
              }}
            />
          ) : null}
        </div>
      ))}

      {attempt.oneQuestionAtATime && !locked ? (
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={index === 0} onClick={() => setIndex((value) => value - 1)}>
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={index >= attempt.questions.length - 1}
            onClick={() => setIndex((value) => value + 1)}
          >
            Next
          </Button>
          <p className="self-center text-sm text-muted-foreground">
            {index + 1} / {attempt.questions.length}
          </p>
        </div>
      ) : null}

      {!locked ? (
        <Button type="button" disabled={pending} onClick={() => void onSubmit()}>
          {pending ? "Submitting…" : "Submit exam"}
        </Button>
      ) : (
        <Button variant="outline" render={<Link href="/my-courses" />}>
          Back to my courses
        </Button>
      )}
    </div>
  );
}

function formatRemaining(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
