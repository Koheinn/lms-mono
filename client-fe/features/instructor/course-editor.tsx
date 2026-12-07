"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { useAuth } from "@/features/auth/auth-provider";
import {
  CourseForm,
  toCourseWriteInput,
  validateCourseForm,
  type CourseFormValues,
} from "@/features/instructor/course-form";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import { ConfirmButton } from "@/features/shared/confirm-button";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import { VerifiedEmailNotice } from "@/features/shared/verified-email-notice";
import { listActiveCategories, type CategoryDto } from "@/lib/api/categories";
import type { CourseDto } from "@/lib/api/courses";
import { getErrorMessage } from "@/lib/api/errors";
import {
  archiveInstructorCourse,
  getInstructorCourse,
  submitInstructorCourse,
  unpublishInstructorCourse,
  updateInstructorCourse,
  withdrawInstructorCourse,
} from "@/lib/api/instructor-courses";
import { formatDate, isAbortError, isCourseEditable, labelize } from "@/lib/catalog/display";

export function CourseEditor() {
  const params = useParams<{ courseId: string }>();
  const courseId = params.courseId;
  const { user } = useAuth();
  const [course, setCourse] = useState<CourseDto | null>(null);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [values, setValues] = useState<CourseFormValues | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const [nextCourse, nextCategories] = await Promise.all([
          getInstructorCourse(courseId, signal),
          listActiveCategories(signal),
        ]);
        if (signal?.aborted) return;
        setCourse(nextCourse);
        setCategories(nextCategories);
        setValues({
          title: nextCourse.title,
          shortDescription: nextCourse.shortDescription,
          description: nextCourse.description,
          categoryId: nextCourse.categoryId,
          thumbnailUrl: nextCourse.thumbnailUrl ?? "",
          difficulty: nextCourse.difficulty,
          language: nextCourse.language,
        });
      } catch (err) {
        if (isAbortError(err)) return;
        setLoadError(getErrorMessage(err, "Unable to load this course"));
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

  async function run(action: () => Promise<CourseDto>, success: string) {
    setError(null);
    setMessage(null);
    setPending(true);
    try {
      const next = await action();
      setCourse(next);
      setValues({
        title: next.title,
        shortDescription: next.shortDescription,
        description: next.description,
        categoryId: next.categoryId,
        thumbnailUrl: next.thumbnailUrl ?? "",
        difficulty: next.difficulty,
        language: next.language,
      });
      setMessage(success);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update this course"));
    } finally {
      setPending(false);
    }
  }

  const editable = course ? isCourseEditable(course.status) : false;

  return (
    <PageShell
      title={course?.title ?? "Course"}
      description="Update draft details, then submit the course for admin review."
      actions={
        course?.status === "PUBLISHED" ? (
          <Button variant="outline" render={<Link href={`/courses/${course.slug}`} />}>
            View public page
          </Button>
        ) : null
      }
    >
      <InstructorNav courseId={courseId} />
      <StatusBlock
        loading={loading}
        error={loadError}
        onRetry={() => void load()}
        loadingLabel="Loading course…"
      >
        {course && values ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm">
              <VerifiedEmailNotice />
              {error ? <AuthMessage>{error}</AuthMessage> : null}
              {message ? <AuthMessage tone="success">{message}</AuthMessage> : null}
              {course.rejectionReason ? (
                <AuthMessage>
                  Rejected: {course.rejectionReason}
                </AuthMessage>
              ) : null}
              {editable ? (
                <CourseForm
                  values={values}
                  categories={mergeCategory(categories, course)}
                  pending={pending}
                  disabled={!user?.emailVerifiedAt}
                  submitLabel="Save changes"
                  onChange={setValues}
                  onSubmit={() => {
                    const validation = validateCourseForm(values);
                    if (validation) {
                      setError(validation);
                      return;
                    }
                    void run(
                      () => updateInstructorCourse(course.id, toCourseWriteInput(values)),
                      "Course details saved.",
                    );
                  }}
                />
              ) : (
                <ReadOnlyCourse course={course} />
              )}
            </div>
            <aside className="h-fit space-y-4 rounded-2xl border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge>{labelize(course.status)}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Updated {formatDate(course.updatedAt)}
                {course.publishedAt ? ` · Published ${formatDate(course.publishedAt)}` : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                {course.sectionCount} sections · {course.lessonCount} lessons ·{" "}
                {course.enrollmentCount} enrolled
              </p>
              {course.status === "PENDING_REVIEW" || course.status === "PUBLISHED" ? (
                <p className="text-sm text-muted-foreground">
                  Withdraw or unpublish this course before editing its details or curriculum.
                </p>
              ) : null}
              <StatusActions
                course={course}
                pending={pending}
                verified={Boolean(user?.emailVerifiedAt)}
                onSubmit={() =>
                  void run(() => submitInstructorCourse(course.id), "Submitted for review.")
                }
                onWithdraw={() =>
                  void run(() => withdrawInstructorCourse(course.id), "Returned to draft.")
                }
                onUnpublish={() =>
                  void run(() => unpublishInstructorCourse(course.id), "Course unpublished.")
                }
                onArchive={() =>
                  void run(() => archiveInstructorCourse(course.id), "Course archived.")
                }
              />
            </aside>
          </div>
        ) : null}
      </StatusBlock>
    </PageShell>
  );
}

function mergeCategory(categories: CategoryDto[], course: CourseDto): CategoryDto[] {
  if (categories.some((category) => category.id === course.categoryId)) return categories;
  return [
    {
      id: course.category.id,
      name: course.category.name,
      slug: course.category.slug,
      description: null,
      imageUrl: null,
      isActive: course.category.isActive,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt,
    },
    ...categories,
  ];
}

function ReadOnlyCourse({ course }: { course: CourseDto }) {
  return (
    <dl className="space-y-3 text-sm">
      <div>
        <dt className="text-muted-foreground">Short description</dt>
        <dd>{course.shortDescription}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Description</dt>
        <dd className="whitespace-pre-wrap">{course.description}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Category</dt>
        <dd>{course.category.name}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Level</dt>
        <dd>{labelize(course.difficulty)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Language</dt>
        <dd>{course.language}</dd>
      </div>
    </dl>
  );
}

function StatusActions({
  course,
  pending,
  verified,
  onSubmit,
  onWithdraw,
  onUnpublish,
  onArchive,
}: {
  course: CourseDto;
  pending: boolean;
  verified: boolean;
  onSubmit: () => void;
  onWithdraw: () => void;
  onUnpublish: () => void;
  onArchive: () => void;
}) {
  const disabled = pending || !verified;
  return (
    <div className="flex flex-col items-start gap-3">
      {course.status === "DRAFT" || course.status === "REJECTED" ? (
        <ConfirmButton
          label="Submit for review"
          confirmText="Send this course to administrators?"
          onConfirm={onSubmit}
          pending={pending}
          disabled={disabled}
        />
      ) : null}
      {course.status === "PENDING_REVIEW" ? (
        <ConfirmButton
          label="Withdraw"
          confirmText="Return this course to draft?"
          onConfirm={onWithdraw}
          pending={pending}
          disabled={disabled}
        />
      ) : null}
      {course.status === "PUBLISHED" ? (
        <ConfirmButton
          label="Unpublish"
          confirmText="Remove this course from the catalog?"
          onConfirm={onUnpublish}
          pending={pending}
          disabled={disabled}
        />
      ) : null}
      {course.status !== "ARCHIVED" ? (
        <ConfirmButton
          label="Archive"
          confirmText="Archive this course? This cannot be undone here."
          onConfirm={onArchive}
          pending={pending}
          disabled={disabled}
          variant="destructive"
        />
      ) : (
        <p className="text-sm text-muted-foreground">This course is archived.</p>
      )}
    </div>
  );
}
