"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CurriculumOutline } from "@/features/catalog/curriculum-outline";
import { useAuth } from "@/features/auth/auth-provider";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import { CoursePayment } from "@/features/payments/course-payment";
import { VerifiedEmailNotice } from "@/features/shared/verified-email-notice";
import { getCurriculum, type CurriculumDto } from "@/lib/api/curriculum";
import { getPublishedCourse, type CourseDto } from "@/lib/api/courses";
import { enrollInCourse } from "@/lib/api/enrollments";
import { ApiError, getErrorMessage } from "@/lib/api/errors";
import { getCourseProgress } from "@/lib/api/learning";
import { formatPrice, isAbortError, isSafeHttpUrl, labelize } from "@/lib/catalog/display";

export function CourseDetail() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { status, user, isAuthenticated } = useAuth();
  const [course, setCourse] = useState<CourseDto | null>(null);
  const [curriculum, setCurriculum] = useState<CurriculumDto | null>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [nextCourse, nextCurriculum] = await Promise.all([
          getPublishedCourse(slug, signal),
          getCurriculum(slug, signal),
        ]);
        if (signal.aborted) return;
        setCourse(nextCourse);
        setCurriculum(nextCurriculum);
      } catch (err) {
        if (isAbortError(err)) return;
        setCourse(null);
        setCurriculum(null);
        setError(getErrorMessage(err, "Unable to load this course"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [slug],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (!course) return;
    document.title = `${course.title} · NovaLearn`;
  }, [course]);

  useEffect(() => {
    if (!course || !isAuthenticated) {
      setEnrolled(false);
      return;
    }
    const controller = new AbortController();
    void getCourseProgress(course.id, controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setEnrolled(true);
      })
      .catch((err: unknown) => {
        if (isAbortError(err)) return;
        if (!controller.signal.aborted) setEnrolled(false);
      });
    return () => controller.abort();
  }, [course, isAuthenticated]);

  async function onEnroll() {
    if (!course) return;
    setActionError(null);
    setPending(true);
    try {
      await enrollInCourse(course.id);
      setEnrolled(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ALREADY_ENROLLED") {
        setEnrolled(true);
        return;
      }
      setActionError(getErrorMessage(err, "Unable to enroll"));
    } finally {
      setPending(false);
    }
  }

  const thumbnail =
    course?.thumbnailUrl && isSafeHttpUrl(course.thumbnailUrl) ? course.thumbnailUrl : null;
  const ownsCourse = Boolean(user && course && user.id === course.instructorId);
  const paid = Boolean(course && Number(course.price) > 0);

  return (
    <PageShell
      title={course?.title ?? "Course"}
      description={course?.shortDescription}
      actions={
        <Button variant="outline" render={<Link href="/courses" />}>
          Back to catalog
        </Button>
      }
    >
      <StatusBlock
        loading={loading || status === "loading"}
        error={error}
        onRetry={() => {
          const controller = new AbortController();
          void load(controller.signal);
        }}
        loadingLabel="Loading course…"
      >
        {course && curriculum ? (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-8">
              {thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumbnail}
                  alt=""
                  className="h-56 w-full rounded-2xl object-cover"
                />
              ) : (
                <div className="h-40 rounded-2xl bg-gradient-to-br from-primary to-indigo-400" />
              )}
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">{course.category.name}</Badge>
                  <Badge variant="outline">{labelize(course.difficulty)}</Badge>
                  <Badge variant="outline">{course.language}</Badge>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-6">{course.description}</p>
              </div>
              <section className="space-y-4">
                <h2 className="text-xl font-semibold tracking-tight">Curriculum</h2>
                <CurriculumOutline slug={course.slug} sections={curriculum.sections} />
              </section>
            </div>
            <aside className="h-fit space-y-4 rounded-2xl border bg-card p-5 shadow-sm lg:sticky lg:top-24">
              <p className="text-2xl font-semibold">{formatPrice(course.price)}</p>
              <p className="text-sm text-muted-foreground">
                {course.instructor.name}
                {" · "}
                {course.sectionCount} sections · {course.lessonCount} lessons
              </p>
              <p className="text-sm text-muted-foreground">
                {course.enrollmentCount} enrolled
              </p>
              <VerifiedEmailNotice />
              {actionError ? <AuthMessage>{actionError}</AuthMessage> : null}
              {paid && isAuthenticated && user?.role === "STUDENT" && !enrolled ? (
                <CoursePayment
                  courseId={course.id}
                  amountLabel={formatPrice(course.price)}
                  hint={course.effectiveKpayHint}
                  verified={Boolean(user.emailVerifiedAt)}
                />
              ) : null}
              <EnrollActions
                slug={course.slug}
                enrolled={enrolled}
                pending={pending}
                paid={paid}
                role={user?.role ?? null}
                authenticated={isAuthenticated}
                verified={Boolean(user?.emailVerifiedAt)}
                ownsCourse={ownsCourse}
                onEnroll={() => void onEnroll()}
              />
            </aside>
          </div>
        ) : null}
      </StatusBlock>
    </PageShell>
  );
}

function EnrollActions({
  slug,
  enrolled,
  pending,
  paid,
  role,
  authenticated,
  verified,
  ownsCourse,
  onEnroll,
}: {
  slug: string;
  enrolled: boolean;
  pending: boolean;
  paid: boolean;
  role: string | null;
  authenticated: boolean;
  verified: boolean;
  ownsCourse: boolean;
  onEnroll: () => void;
}) {
  if (enrolled) {
    return (
      <div className="space-y-2">
        <Button className="w-full" render={<Link href={`/learn/${slug}`} />}>
          Continue learning
        </Button>
        <Button className="w-full" variant="outline" render={<Link href={`/learn/${slug}/exams`} />}>
          Course exams
        </Button>
      </div>
    );
  }
  if (!authenticated) {
    return (
      <div className="space-y-2">
        <Button className="w-full" render={<Link href={`/login?next=/courses/${slug}`} />}>
          Log in to enroll
        </Button>
        <Button className="w-full" variant="outline" render={<Link href="/register" />}>
          Create student account
        </Button>
      </div>
    );
  }
  if (role === "STUDENT") {
    if (paid) return null;
    return (
      <Button className="w-full" disabled={pending || !verified} onClick={onEnroll}>
        {pending ? "Enrolling…" : "Enroll for free"}
      </Button>
    );
  }
  if (ownsCourse) {
    return (
      <Button className="w-full" variant="outline" render={<Link href="/instructor/courses" />}>
        Manage in instructor studio
      </Button>
    );
  }
  return (
    <p className="text-sm text-muted-foreground">
      Only student accounts can enroll. Instructor and admin accounts can review the curriculum here.
    </p>
  );
}
