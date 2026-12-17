"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import {
  createInstructorExam,
  listInstructorExams,
  type InstructorExam,
} from "@/lib/api/exams";
import { getErrorMessage } from "@/lib/api/errors";
import { isAbortError } from "@/lib/catalog/display";

export function ExamList() {
  const params = useParams<{ courseId: string }>();
  const courseId = params.courseId;
  const router = useRouter();
  const [exams, setExams] = useState<InstructorExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("60");
  const [passingScorePercent, setPassingScorePercent] = useState("60");
  const [maxAttempts, setMaxAttempts] = useState("1");
  const [maxFocusLosses, setMaxFocusLosses] = useState("3");
  const [proctorMeetingUrl, setProctorMeetingUrl] = useState("");
  const [requireFullscreen, setRequireFullscreen] = useState(true);
  const [oneQuestionAtATime, setOneQuestionAtATime] = useState(true);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const rows = await listInstructorExams(courseId, signal);
        if (!signal?.aborted) setExams(rows);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load exams"));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [courseId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (title.trim().length < 3) {
      setFormError("Title must be at least 3 characters.");
      return;
    }
    setPending(true);
    try {
      const created = await createInstructorExam(courseId, {
        title: title.trim(),
        description: description.trim() || null,
        durationMinutes: Number(durationMinutes),
        passingScorePercent: Number(passingScorePercent),
        maxAttempts: Number(maxAttempts),
        maxFocusLosses: Number(maxFocusLosses),
        proctorMeetingUrl: proctorMeetingUrl.trim() || null,
        requireFullscreen,
        oneQuestionAtATime,
        shuffleQuestions,
        isPublished: false,
      });
      router.push(`/instructor/courses/${courseId}/exams/${created.id}`);
    } catch (err) {
      setFormError(getErrorMessage(err, "Unable to create the exam"));
      setPending(false);
    }
  }

  return (
    <PageShell title="Exams" description="Build exams for this course. Publish one when students should see it.">
      <InstructorNav courseId={courseId} />
      <StatusBlock loading={loading} error={error} onRetry={() => void load()} loadingLabel="Loading exams…">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-3">
            {exams.length === 0 ? (
              <p className="text-sm text-muted-foreground">No exams yet.</p>
            ) : (
              exams.map((exam) => (
                <div key={exam.id} className="rounded-xl border bg-card p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{exam.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {exam.durationMinutes} min · {exam.questionCount} questions ·{" "}
                        {exam.isPublished ? "Published" : "Draft"}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      render={<Link href={`/instructor/courses/${courseId}/exams/${exam.id}`} />}
                    >
                      Edit
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
          <form className="h-fit space-y-3 rounded-xl border bg-card p-4 shadow-sm" onSubmit={(event) => void onCreate(event)}>
            <p className="font-medium">New exam</p>
            {formError ? <AuthMessage>{formError}</AuthMessage> : null}
            <div className="space-y-2">
              <Label htmlFor="exam-title">Title</Label>
              <Input id="exam-title" value={title} onChange={(event) => setTitle(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exam-description">Description</Label>
              <Textarea id="exam-description" value={description} onChange={(event) => setDescription(event.target.value)} />
            </div>
            <NumberField id="exam-duration" label="Duration (minutes)" value={durationMinutes} onChange={setDurationMinutes} />
            <NumberField id="exam-pass" label="Passing score %" value={passingScorePercent} onChange={setPassingScorePercent} />
            <NumberField id="exam-attempts" label="Max attempts" value={maxAttempts} onChange={setMaxAttempts} />
            <NumberField id="exam-focus" label="Max focus losses" value={maxFocusLosses} onChange={setMaxFocusLosses} />
            <div className="space-y-2">
              <Label htmlFor="exam-meeting">Proctor meeting URL</Label>
              <Input
                id="exam-meeting"
                value={proctorMeetingUrl}
                placeholder="https://"
                onChange={(event) => setProctorMeetingUrl(event.target.value)}
              />
            </div>
            <Check label="Shuffle questions" checked={shuffleQuestions} onChange={setShuffleQuestions} />
            <Check label="One question at a time" checked={oneQuestionAtATime} onChange={setOneQuestionAtATime} />
            <Check label="Require fullscreen" checked={requireFullscreen} onChange={setRequireFullscreen} />
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create exam"}
            </Button>
          </form>
        </div>
      </StatusBlock>
    </PageShell>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="number" min={0} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}
