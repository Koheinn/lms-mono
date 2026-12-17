"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { InlineNotice, PanelMessage } from "@/components/shared/feedback";
import { CourseStatusBadge } from "@/components/shared/status-badge";
import { getAdminCourse, type AdminCourse } from "@/lib/api/admin-courses";
import { listAdminCourseExams, type AdminExam } from "@/lib/api/exams";
import { getErrorMessage, isAbortError } from "@/lib/api/errors";
import { formatDateTime, formatEnumLabel } from "@/lib/format";
import { CourseActionButtons } from "./course-actions";

export function CourseDetail({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<AdminCourse | null>(null);
  const [exams, setExams] = useState<AdminExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const next = await getAdminCourse(courseId, signal);
        if (signal.aborted) return;
        setCourse(next);
        const nextExams = await listAdminCourseExams(courseId, signal).catch(() => []);
        if (!signal.aborted) setExams(nextExams);
      } catch (err) {
        if (signal.aborted || isAbortError(err)) return;
        setCourse(null);
        setError(getErrorMessage(err, "Unable to load this course"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [courseId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadKey]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={course?.title ?? "Course"}
        description={course?.shortDescription ?? "Moderation detail for this course."}
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Courses", href: "/courses" },
          { label: course?.title ?? "Detail" },
        ]}
        actions={
          <Button variant="outline" render={<Link href="/courses" />}>
            Back to courses
          </Button>
        }
      />

      <div className="space-y-4">
        {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
        {message ? <InlineNotice tone="success">{message}</InlineNotice> : null}
        {loading ? <PanelMessage>Loading course…</PanelMessage> : null}
        {!loading && !course && !error ? <PanelMessage>Course not found.</PanelMessage> : null}

        {course ? (
          <Card className="shadow-sm">
            <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <CardTitle className="text-base">{course.title}</CardTitle>
                <CourseStatusBadge status={course.status} />
              </div>
              <CourseActionButtons
                course={course}
                onChanged={(updated) => {
                  setCourse(updated);
                  setMessage(`${updated.title} is now ${formatEnumLabel(updated.status)}.`);
                  setReloadKey((value) => value + 1);
                }}
              />
            </CardHeader>
            <CardContent className="space-y-6">
              {course.rejectionReason ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
                  <p className="font-medium">Rejection reason</p>
                  <p className="mt-1 whitespace-pre-wrap">{course.rejectionReason}</p>
                </div>
              ) : null}
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {course.description}
              </p>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field label="Instructor">{course.instructor.name}</Field>
                <Field label="Category">
                  {course.category.name}
                  {course.category.isActive ? "" : " (inactive)"}
                </Field>
                <Field label="Slug">{course.slug}</Field>
                <Field label="Difficulty">{formatEnumLabel(course.difficulty)}</Field>
                <Field label="Language">{course.language}</Field>
                <Field label="Price">{course.price}</Field>
                <Field label="KPay hint">{course.kpayAccountHint || course.effectiveKpayHint || "—"}</Field>
                <Field label="Sections">{course.sectionCount}</Field>
                <Field label="Lessons">{course.lessonCount}</Field>
                <Field label="Enrollments">{course.enrollmentCount}</Field>
                <Field label="Published">
                  {course.publishedAt ? formatDateTime(course.publishedAt) : "Not published"}
                </Field>
                <Field label="Reviewed">
                  {course.reviewedAt ? formatDateTime(course.reviewedAt) : "Not reviewed"}
                </Field>
                <Field label="Updated">{formatDateTime(course.updatedAt)}</Field>
              </dl>
              <div className="space-y-2">
                <p className="text-sm font-medium">Exams</p>
                {exams.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No exams on this course.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {exams.map((exam) => (
                      <li key={exam.id} className="rounded-lg border px-3 py-2">
                        {exam.title} · {exam.questionCount} questions · {exam.durationMinutes} min ·{" "}
                        {exam.isPublished ? "published" : "draft"}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}
