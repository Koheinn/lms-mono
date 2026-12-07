"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import {
  CourseForm,
  emptyCourseForm,
  toCourseWriteInput,
  validateCourseForm,
  type CourseFormValues,
} from "@/features/instructor/course-form";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import { VerifiedEmailNotice } from "@/features/shared/verified-email-notice";
import { useAuth } from "@/features/auth/auth-provider";
import { listActiveCategories, type CategoryDto } from "@/lib/api/categories";
import { getErrorMessage } from "@/lib/api/errors";
import { createInstructorCourse } from "@/lib/api/instructor-courses";

export function CreateCoursePanel() {
  const router = useRouter();
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [values, setValues] = useState<CourseFormValues>(emptyCourseForm());
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void listActiveCategories(controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setCategories(next);
        setValues((current) => ({
          ...current,
          categoryId: current.categoryId || next[0]?.id || "",
        }));
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(getErrorMessage(err, "Unable to load categories"));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function onSubmit() {
    const validation = validateCourseForm(values);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const created = await createInstructorCourse(toCourseWriteInput(values));
      router.push(`/instructor/courses/${created.id}/curriculum`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create the course"));
      setPending(false);
    }
  }

  return (
    <PageShell
      title="New course"
      description="Creates a draft. You can add sections and lessons before submitting it for review."
      width="3xl"
    >
      <InstructorNav />
      <VerifiedEmailNotice />
      <div className="mt-4">
        <StatusBlock loading={loading} error={loadError} loadingLabel="Loading categories…">
          {categories.length === 0 ? (
            <AuthMessage tone="info">
              An administrator needs to add an active category before you can create a course.
            </AuthMessage>
          ) : (
            <div className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm">
              {error ? <AuthMessage>{error}</AuthMessage> : null}
              <CourseForm
                values={values}
                categories={categories}
                pending={pending}
                disabled={!user?.emailVerifiedAt}
                submitLabel="Create draft"
                onChange={setValues}
                onSubmit={() => void onSubmit()}
              />
            </div>
          )}
        </StatusBlock>
      </div>
    </PageShell>
  );
}
