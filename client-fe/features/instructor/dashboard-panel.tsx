"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import {
  listInstructorCourses,
} from "@/lib/api/instructor-courses";
import type { CourseDto, CourseStatus } from "@/lib/api/courses";
import { getErrorMessage } from "@/lib/api/errors";
import { formatDate, isAbortError, labelize } from "@/lib/catalog/display";

const STATUSES: CourseStatus[] = [
  "DRAFT",
  "PENDING_REVIEW",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
];

export function InstructorDashboard() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [recent, setRecent] = useState<CourseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [countResults, recentResult] = await Promise.all([
        Promise.all(
          STATUSES.map(async (status) => {
            const result = await listInstructorCourses(
              { status, page: 1, pageSize: 1 },
              signal,
            );
            return [status, result.meta?.totalItems ?? 0] as const;
          }),
        ),
        listInstructorCourses({ page: 1, pageSize: 5, sort: "updatedAt", order: "desc" }, signal),
      ]);
      if (signal.aborted) return;
      setCounts(Object.fromEntries(countResults));
      setRecent(recentResult.data);
    } catch (err) {
      if (isAbortError(err)) return;
      setError(getErrorMessage(err, "Unable to load your courses"));
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const total = STATUSES.reduce((sum, status) => sum + (counts[status] ?? 0), 0);

  return (
    <PageShell
      title="Instructor"
      description="Draft courses, send them for review, and see who has enrolled."
      actions={
        <Button render={<Link href="/instructor/courses/new" />}>New course</Button>
      }
    >
      <InstructorNav />
      <StatusBlock
        loading={loading}
        error={error}
        onRetry={() => {
          const controller = new AbortController();
          void load(controller.signal);
        }}
        loadingLabel="Loading instructor dashboard…"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label="All courses" value={String(total)} />
          {STATUSES.map((status) => (
            <Stat key={status} label={labelize(status)} value={String(counts[status] ?? 0)} />
          ))}
        </div>
        <section className="mt-8 space-y-3">
          <h2 className="text-lg font-semibold">Recently updated</h2>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You have not created a course yet.
            </p>
          ) : (
            <ul className="divide-y rounded-2xl border bg-card shadow-sm">
              {recent.map((course) => (
                <li key={course.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{course.title}</p>
                    <p className="text-sm text-muted-foreground">
                      Updated {formatDate(course.updatedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{labelize(course.status)}</Badge>
                    <Button variant="outline" render={<Link href={`/instructor/courses/${course.id}`} />}>
                      Open
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </StatusBlock>
    </PageShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <p className="text-2xl font-semibold text-primary">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
