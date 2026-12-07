"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpenCheck,
  ClipboardList,
  GraduationCap,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineNotice } from "@/components/shared/feedback";
import {
  getAdminDashboard,
  getEnrollmentStats,
  type AdminDashboard,
  type EnrollmentStats,
} from "@/lib/api/admin-dashboard";
import { getErrorMessage, isAbortError } from "@/lib/api/errors";

export function DashboardHome() {
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [enrollments, setEnrollments] = useState<EnrollmentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enrollmentError, setEnrollmentError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setEnrollmentError(null);

    void (async () => {
      const [dashboardResult, enrollmentResult] = await Promise.allSettled([
        getAdminDashboard(controller.signal),
        getEnrollmentStats(controller.signal),
      ]);
      if (controller.signal.aborted) return;

      if (dashboardResult.status === "fulfilled") {
        setDashboard(dashboardResult.value);
      } else if (!isAbortError(dashboardResult.reason)) {
        setDashboard(null);
        setError(getErrorMessage(dashboardResult.reason, "Unable to load dashboard"));
      }

      if (enrollmentResult.status === "fulfilled") {
        setEnrollments(enrollmentResult.value);
      } else if (!isAbortError(enrollmentResult.reason)) {
        setEnrollments(null);
        setEnrollmentError(
          getErrorMessage(enrollmentResult.reason, "Unable to load enrollment stats"),
        );
      }

      setLoading(false);
    })();

    return () => controller.abort();
  }, [reloadKey]);

  if (loading && !dashboard) {
    return <PanelLoading label="Loading dashboard…" />;
  }

  if (error || !dashboard) {
    return (
      <div className="space-y-3">
        <InlineNotice tone="error">{error ?? "Unable to load dashboard"}</InlineNotice>
        <Button variant="outline" onClick={() => setReloadKey((value) => value + 1)}>
          Try again
        </Button>
      </div>
    );
  }

  const cards = [
    {
      label: "Students",
      value: dashboard.users.students,
      hint: `${dashboard.users.active.toLocaleString()} active accounts`,
      icon: Users,
      href: "/users",
    },
    {
      label: "Instructors",
      value: dashboard.users.instructors,
      hint: "Assigned after application approval",
      icon: GraduationCap,
      href: "/users?role=INSTRUCTOR",
    },
    {
      label: "Published courses",
      value: dashboard.courses.published,
      hint: `${dashboard.courses.total.toLocaleString()} courses in the catalog`,
      icon: BookOpenCheck,
      href: "/courses?status=PUBLISHED",
    },
    {
      label: "Pending applications",
      value: dashboard.pendingInstructorApplications,
      hint: "Awaiting admin review",
      icon: ClipboardList,
      href: "/instructor-applications",
    },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="h-full shadow-sm transition-colors hover:bg-muted/40">
                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {card.label}
                  </CardTitle>
                  <span className="rounded-lg bg-primary/10 p-2 text-primary">
                    <Icon className="size-4" aria-hidden />
                  </span>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">
                    {card.value.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{card.hint}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Shortcut
          href="/instructor-applications"
          title="Pending applications"
          value={dashboard.pendingInstructorApplications}
          detail="Review instructor requests"
        />
        <Shortcut
          href="/courses?status=PENDING_REVIEW"
          title="Pending courses"
          value={dashboard.courses.pendingReview}
          detail={`${dashboard.courses.rejected.toLocaleString()} rejected · ${dashboard.courses.draft.toLocaleString()} drafts`}
        />
        <Shortcut
          href="/users"
          title="Users"
          value={dashboard.users.total}
          detail={`${dashboard.users.suspended.toLocaleString()} suspended · ${dashboard.users.admins.toLocaleString()} admins`}
        />
        <Shortcut
          href="#enrollments"
          title="Enrollments"
          value={dashboard.enrollments.total}
          detail={`${dashboard.enrollments.active.toLocaleString()} active · ${dashboard.categories.active.toLocaleString()} active categories`}
        />
      </div>

      <section id="enrollments" className="scroll-mt-20">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Enrollments</CardTitle>
            <p className="text-sm text-muted-foreground">
              {dashboard.categories.active.toLocaleString()} of{" "}
              {dashboard.categories.total.toLocaleString()} categories are active.
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            {enrollmentError ? (
              <InlineNotice tone="error">{enrollmentError}</InlineNotice>
            ) : null}
            {enrollments ? <EnrollmentPanel stats={enrollments} /> : null}
            {!enrollments && !enrollmentError ? (
              <p className="text-sm text-muted-foreground">Enrollment stats are unavailable.</p>
            ) : null}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function PanelLoading({ label }: { label: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground shadow-sm">
      {label}
    </div>
  );
}

function Shortcut({
  href,
  title,
  value,
  detail,
}: {
  href: string;
  title: string;
  value: number;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border bg-card p-4 shadow-sm transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </Link>
  );
}

function EnrollmentPanel({ stats }: { stats: EnrollmentStats }) {
  const max = Math.max(1, ...stats.topCourses.map((course) => course.enrollments));

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <Stat label="Active" value={stats.active} />
        <Stat label="Completed" value={stats.completed} />
        <Stat label="Cancelled" value={stats.cancelled} />
        <Stat label="Last 30 days" value={stats.last30Days} />
      </dl>
      <div className="space-y-3">
        <p className="text-sm font-medium">Top courses</p>
        {stats.topCourses.length === 0 ? (
          <p className="text-sm text-muted-foreground">No enrollments yet.</p>
        ) : (
          stats.topCourses.map((course) => (
            <div key={course.courseId}>
              <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                <Link
                  href={`/courses/${course.courseId}`}
                  className="truncate font-medium hover:underline"
                >
                  {course.title}
                </Link>
                <span className="text-muted-foreground">{course.enrollments}</span>
              </div>
              <div className="h-2 rounded-full bg-muted">
                <div
                  className="h-2 rounded-full bg-primary"
                  style={{ width: `${(course.enrollments / max) * 100}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-muted/50 px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold">{value.toLocaleString()}</dd>
    </div>
  );
}
