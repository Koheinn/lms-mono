"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import {
  addExamQuestion,
  deleteExamQuestion,
  deleteInstructorExam,
  getInstructorExam,
  listExamAttempts,
  reorderExamQuestions,
  updateInstructorExam,
  type AttemptSummary,
  type ExamQuestionType,
  type InstructorExam,
} from "@/lib/api/exams";
import { getErrorMessage } from "@/lib/api/errors";
import { isAbortError, isSafeHttpUrl } from "@/lib/catalog/display";

export function ExamEditor() {
  const params = useParams<{ courseId: string; examId: string }>();
  const router = useRouter();
  const { courseId, examId } = params;
  const [exam, setExam] = useState<InstructorExam | null>(null);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [type, setType] = useState<ExamQuestionType>("MULTIPLE_CHOICE");
  const [optionsText, setOptionsText] = useState("Option A\nOption B");
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [trueFalse, setTrueFalse] = useState(true);
  const [points, setPoints] = useState("1");

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [nextExam, nextAttempts] = await Promise.all([
          getInstructorExam(examId, signal),
          listExamAttempts(examId, signal),
        ]);
        if (signal?.aborted) return;
        setExam(nextExam);
        setAttempts(nextAttempts);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load this exam"));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [examId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    if (!exam) return;
    setPending(true);
    setMessage(null);
    setError(null);
    try {
      const next = await updateInstructorExam(exam.id, {
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        proctorMeetingUrl: exam.proctorMeetingUrl,
        maxFocusLosses: exam.maxFocusLosses,
        maxAttempts: exam.maxAttempts,
        passingScorePercent: exam.passingScorePercent,
        shuffleQuestions: exam.shuffleQuestions,
        oneQuestionAtATime: exam.oneQuestionAtATime,
        requireFullscreen: exam.requireFullscreen,
        isPublished: exam.isPublished,
      });
      setExam(next);
      setMessage("Exam saved.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save the exam"));
    } finally {
      setPending(false);
    }
  }

  async function onAddQuestion(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const options = optionsText.split("\n").map((line) => line.trim()).filter(Boolean);
    setPending(true);
    try {
      await addExamQuestion(examId, {
        type,
        prompt,
        points: Number(points) || 1,
        ...(type === "MULTIPLE_CHOICE"
          ? { options, correctAnswer: correctAnswer.trim() }
          : type === "TRUE_FALSE"
            ? { correctAnswer: trueFalse }
            : { correctAnswer: correctAnswer.trim() }),
      });
      setPrompt("");
      setMessage("Question added.");
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to add the question"));
    } finally {
      setPending(false);
    }
  }

  async function move(index: number, direction: -1 | 1) {
    if (!exam?.questions) return;
    const next = [...exam.questions];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const current = next[index];
    const swap = next[target];
    if (!current || !swap) return;
    next[index] = swap;
    next[target] = current;
    setPending(true);
    try {
      const updated = await reorderExamQuestions(examId, next.map((question) => question.id));
      setExam(updated);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to reorder questions"));
    } finally {
      setPending(false);
    }
  }

  async function removeQuestion(questionId: string) {
    setPending(true);
    try {
      await deleteExamQuestion(examId, questionId);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete the question"));
    } finally {
      setPending(false);
    }
  }

  async function removeExam() {
    setPending(true);
    try {
      await deleteInstructorExam(examId);
      router.push(`/instructor/courses/${courseId}/exams`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete the exam"));
      setPending(false);
    }
  }

  const meeting =
    exam?.proctorMeetingUrl && isSafeHttpUrl(exam.proctorMeetingUrl) ? exam.proctorMeetingUrl : null;

  return (
    <PageShell title={exam?.title ?? "Exam"} description="Questions, proctor meeting, and student attempts.">
      <InstructorNav courseId={courseId} />
      <StatusBlock loading={loading} error={error} onRetry={() => void load()} loadingLabel="Loading exam…">
        {exam ? (
          <div className="space-y-8">
            {message ? <AuthMessage tone="success">{message}</AuthMessage> : null}
            <form className="grid gap-4 rounded-xl border bg-card p-4 shadow-sm sm:grid-cols-2" onSubmit={(event) => void saveSettings(event)}>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="title">Title</Label>
                <Input id="title" value={exam.title} onChange={(event) => setExam({ ...exam, title: event.target.value })} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="meeting">Proctor meeting URL</Label>
                <Input
                  id="meeting"
                  value={exam.proctorMeetingUrl ?? ""}
                  onChange={(event) => setExam({ ...exam, proctorMeetingUrl: event.target.value || null })}
                />
                {meeting ? (
                  <a className="text-sm text-primary underline" href={meeting} target="_blank" rel="noreferrer">
                    Open proctor meeting
                  </a>
                ) : null}
              </div>
              <Field label="Minutes" value={String(exam.durationMinutes)} onChange={(value) => setExam({ ...exam, durationMinutes: Number(value) })} />
              <Field label="Pass %" value={String(exam.passingScorePercent)} onChange={(value) => setExam({ ...exam, passingScorePercent: Number(value) })} />
              <Field label="Max attempts" value={String(exam.maxAttempts)} onChange={(value) => setExam({ ...exam, maxAttempts: Number(value) })} />
              <Field label="Max focus losses" value={String(exam.maxFocusLosses)} onChange={(value) => setExam({ ...exam, maxFocusLosses: Number(value) })} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={exam.isPublished} onChange={(event) => setExam({ ...exam, isPublished: event.target.checked })} />
                Published for enrolled students
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={exam.requireFullscreen} onChange={(event) => setExam({ ...exam, requireFullscreen: event.target.checked })} />
                Require fullscreen
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={exam.oneQuestionAtATime} onChange={(event) => setExam({ ...exam, oneQuestionAtATime: event.target.checked })} />
                One question at a time
              </label>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" disabled={pending}>Save exam</Button>
                <Button type="button" variant="destructive" disabled={pending} onClick={() => void removeExam()}>
                  Delete exam
                </Button>
              </div>
            </form>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold">Questions</h2>
              {(exam.questions ?? []).map((question, index) => (
                <div key={question.id} className="rounded-xl border p-4">
                  <p className="text-sm font-medium">{index + 1}. {question.prompt}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {question.type} · {question.points} pts · key hidden from students
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={pending || index === 0} onClick={() => void move(index, -1)}>Up</Button>
                    <Button type="button" size="sm" variant="outline" disabled={pending || index === (exam.questions?.length ?? 0) - 1} onClick={() => void move(index, 1)}>Down</Button>
                    <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => void removeQuestion(question.id)}>Delete</Button>
                  </div>
                </div>
              ))}
              <form className="space-y-3 rounded-xl border bg-card p-4" onSubmit={(event) => void onAddQuestion(event)}>
                <NativeSelect value={type} onChange={(event) => setType(event.target.value as ExamQuestionType)}>
                  <option value="MULTIPLE_CHOICE">Multiple choice</option>
                  <option value="TRUE_FALSE">True / false</option>
                  <option value="SHORT_ANSWER">Short answer</option>
                </NativeSelect>
                <Textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Prompt" required minLength={3} />
                {type === "MULTIPLE_CHOICE" ? (
                  <Textarea value={optionsText} onChange={(event) => setOptionsText(event.target.value)} placeholder="One option per line" />
                ) : null}
                {type === "TRUE_FALSE" ? (
                  <NativeSelect value={trueFalse ? "true" : "false"} onChange={(event) => setTrueFalse(event.target.value === "true")}>
                    <option value="true">Correct answer: True</option>
                    <option value="false">Correct answer: False</option>
                  </NativeSelect>
                ) : (
                  <Input value={correctAnswer} onChange={(event) => setCorrectAnswer(event.target.value)} placeholder="Correct answer" required />
                )}
                <Input type="number" min={1} max={100} value={points} onChange={(event) => setPoints(event.target.value)} />
                <Button type="submit" disabled={pending}>Add question</Button>
              </form>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold">Attempts</h2>
              {attempts.length === 0 ? (
                <p className="text-sm text-muted-foreground">No attempts yet.</p>
              ) : (
                attempts.map((attempt) => (
                  <div key={attempt.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm">
                    <div>
                      <p className="font-medium">{attempt.studentName}</p>
                      <p className="text-muted-foreground">
                        {attempt.status.toLowerCase()} · focus {attempt.focusLossCount} · tab {attempt.tabSwitchCount} · fullscreen {attempt.fullscreenExitCount} · events {attempt.eventCount}
                        {attempt.scorePercent != null ? ` · ${attempt.scorePercent}%` : ""}
                      </p>
                    </div>
                    <Button variant="outline" render={<Link href={`/instructor/courses/${courseId}/exams/${examId}/attempts/${attempt.id}`} />}>
                      Review
                    </Button>
                  </div>
                ))
              )}
            </section>
          </div>
        ) : null}
      </StatusBlock>
    </PageShell>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input type="number" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
