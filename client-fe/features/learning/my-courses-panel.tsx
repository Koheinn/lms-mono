"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/features/shared/page-shell";
import { PaginationBar } from "@/features/shared/pagination-bar";
import { EmptyState, StatusBlock } from "@/features/shared/status-block";
import { listMyEnrollments, type EnrollmentDto } from "@/lib/api/enrollments";
import { getErrorMessage } from "@/lib/api/errors";
import { formatDate, isAbortError, labelize } from "@/lib/catalog/display";

export function MyCoursesPanel() {
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [items, setItems] = useState<EnrollmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await listMyEnrollments({ page, pageSize: 10, order: "desc" }, signal);
        if (signal.aborted) return;
        setItems(result.data);
        setTotalPages(result.meta?.totalPages ?? 1);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load enrollments"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <PageShell
      title="My courses"
      description="Every course you have enrolled in."
      actions={
        <Button variant="outline" render={<Link href="/courses" />}>
          Find a course
        </Button>
      }
    >
      <StatusBlock
        loading={loading}
        error={error}
        onRetry={() => {
          const controller = new AbortController();
          void load(controller.signal);
        }}
        loadingLabel="Loading enrollments…"
      >
        {items.length === 0 ? (
          <EmptyState title="No enrollments yet">
            <Link href="/courses" className="font-medium text-primary underline-offset-4 hover:underline">
              Explore courses
            </Link>
          </EmptyState>
        ) : (
          <ul className="divide-y rounded-2xl border bg-card shadow-sm">
            {items.map((enrollment) => (
              <li
                key={enrollment.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{enrollment.course?.title ?? "Course"}</p>
                  <p className="text-sm text-muted-foreground">
                    Enrolled {formatDate(enrollment.enrolledAt)}
                    {enrollment.completedAt
                      ? ` · Completed ${formatDate(enrollment.completedAt)}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={enrollment.status === "COMPLETED" ? "default" : "secondary"}>
                    {labelize(enrollment.status)}
                  </Badge>
                  {enrollment.course ? (
                    <>
                      <Button
                        variant="outline"
                        render={<Link href={`/courses/${enrollment.course.slug}`} />}
                      >
                        Details
                      </Button>
                      <Button render={<Link href={`/learn/${enrollment.course.slug}`} />}>
                        Learn
                      </Button>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        <PaginationBar page={page} totalPages={totalPages} onPage={setPage} />
      </StatusBlock>
    </PageShell>
  );
}
