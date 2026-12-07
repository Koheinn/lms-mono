"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import { PageShell } from "@/features/shared/page-shell";
import { PaginationBar } from "@/features/shared/pagination-bar";
import { EmptyState, StatusBlock } from "@/features/shared/status-block";
import type { CourseDto, CourseStatus } from "@/lib/api/courses";
import { getErrorMessage } from "@/lib/api/errors";
import { listInstructorCourses } from "@/lib/api/instructor-courses";
import { formatDate, isAbortError, labelize } from "@/lib/catalog/display";

const STATUSES: Array<{ value: "" | CourseStatus; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "PENDING_REVIEW", label: "Pending review" },
  { value: "PUBLISHED", label: "Published" },
  { value: "REJECTED", label: "Rejected" },
  { value: "ARCHIVED", label: "Archived" },
];

export function InstructorCourseList() {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [status, setStatus] = useState<"" | CourseStatus>("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [courses, setCourses] = useState<CourseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await listInstructorCourses(
          {
            q: submitted || undefined,
            status: status || undefined,
            page,
            pageSize: 10,
            sort: "updatedAt",
            order: "desc",
          },
          signal,
        );
        if (signal.aborted) return;
        setCourses(result.data);
        setTotalPages(result.meta?.totalPages ?? 1);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load courses"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [page, status, submitted],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <PageShell
      title="My courses"
      description="Courses you own, including drafts that are not in the public catalog."
      actions={
        <Button render={<Link href="/instructor/courses/new" />}>New course</Button>
      }
    >
      <InstructorNav />
      <form
        className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSubmitted(query.trim());
        }}
      >
        <div className="flex-1 space-y-2">
          <Label htmlFor="instructor-q">Search</Label>
          <Input
            id="instructor-q"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your courses"
          />
        </div>
        <div className="space-y-2 sm:w-52">
          <Label htmlFor="instructor-status">Status</Label>
          <NativeSelect
            id="instructor-status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as "" | CourseStatus);
              setPage(1);
            }}
          >
            {STATUSES.map((item) => (
              <option key={item.label} value={item.value}>
                {item.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit">Search</Button>
      </form>
      <StatusBlock
        loading={loading}
        error={error}
        onRetry={() => {
          const controller = new AbortController();
          void load(controller.signal);
        }}
        loadingLabel="Loading courses…"
      >
        {courses.length === 0 ? (
          <EmptyState title="No courses matched">
            <Link
              href="/instructor/courses/new"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Create a draft course
            </Link>
          </EmptyState>
        ) : (
          <ul className="divide-y rounded-2xl border bg-card shadow-sm">
            {courses.map((course) => (
              <li key={course.id} className="space-y-3 px-4 py-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-medium">{course.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {course.lessonCount} lessons · Updated {formatDate(course.updatedAt)}
                    </p>
                  </div>
                  <Badge variant="secondary">{labelize(course.status)}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" render={<Link href={`/instructor/courses/${course.id}`} />}>
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    render={<Link href={`/instructor/courses/${course.id}/curriculum`} />}
                  >
                    Curriculum
                  </Button>
                  <Button
                    variant="outline"
                    render={<Link href={`/instructor/courses/${course.id}/enrollments`} />}
                  >
                    Enrollments
                  </Button>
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
