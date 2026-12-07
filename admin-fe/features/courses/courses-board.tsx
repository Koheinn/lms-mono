"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InlineNotice, Pager, PanelMessage } from "@/components/shared/feedback";
import { CourseStatusBadge } from "@/components/shared/status-badge";
import {
  listAdminCourses,
  type AdminCourse,
  type CourseStatusFilter,
} from "@/lib/api/admin-courses";
import { getErrorMessage, isAbortError } from "@/lib/api/errors";
import { formatDate, formatEnumLabel } from "@/lib/format";
import { CourseActionButtons } from "./course-actions";

const PAGE_SIZE = 10;

export function CoursesBoard({ initialStatus }: { initialStatus: CourseStatusFilter }) {
  const [status, setStatus] = useState<CourseStatusFilter>(initialStatus);
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(draftQuery.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftQuery]);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await listAdminCourses({
          status: status === "ALL" ? undefined : status,
          q: query || undefined,
          page,
          pageSize: PAGE_SIZE,
          signal,
        });
        if (signal.aborted) return;
        setCourses(result.data);
        setTotalPages(result.meta?.totalPages ?? 1);
        setTotalItems(result.meta?.totalItems ?? result.data.length);
      } catch (err) {
        if (signal.aborted || isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load courses"));
        setCourses([]);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [page, query, status],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadKey]);

  return (
    <div className="space-y-4">
      {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
      {message ? <InlineNotice tone="success">{message}</InlineNotice> : null}

      <div className="max-w-md space-y-2">
        <Label htmlFor="course-search">Search</Label>
        <Input
          id="course-search"
          value={draftQuery}
          onChange={(event) => setDraftQuery(event.target.value)}
          placeholder="Title or short description"
        />
      </div>

      <Tabs
        value={status}
        onValueChange={(value) => {
          setStatus((value as CourseStatusFilter | null) ?? "PENDING_REVIEW");
          setPage(1);
          setMessage(null);
        }}
      >
        <TabsList className="flex h-auto flex-wrap gap-1">
          <TabsTrigger value="PENDING_REVIEW">Pending</TabsTrigger>
          <TabsTrigger value="PUBLISHED">Published</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          <TabsTrigger value="DRAFT">Draft</TabsTrigger>
          <TabsTrigger value="ARCHIVED">Archived</TabsTrigger>
          <TabsTrigger value="ALL">All</TabsTrigger>
        </TabsList>
        <TabsContent value={status} className="mt-4 space-y-4">
          {loading ? (
            <PanelMessage>Loading courses…</PanelMessage>
          ) : courses.length === 0 ? (
            <PanelMessage>No courses in this view.</PanelMessage>
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead className="hidden md:table-cell">Instructor</TableHead>
                    <TableHead className="hidden lg:table-cell">Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Updated</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {courses.map((course) => (
                    <TableRow key={course.id}>
                      <TableCell>
                        <p className="font-medium">{course.title}</p>
                        <p className="text-xs text-muted-foreground md:hidden">
                          {course.instructor.name}
                        </p>
                        {course.rejectionReason ? (
                          <p className="mt-1 max-w-sm text-xs text-rose-700">
                            Rejection: {course.rejectionReason}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {course.instructor.name}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {course.category.name}
                      </TableCell>
                      <TableCell>
                        <CourseStatusBadge status={course.status} />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">
                        {formatDate(course.updatedAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            render={<Link href={`/courses/${course.id}`} />}
                          >
                            View
                          </Button>
                          <CourseActionButtons
                            course={course}
                            onChanged={(updated) => {
                              setMessage(`${updated.title} is now ${formatEnumLabel(updated.status)}.`);
                              setReloadKey((value) => value + 1);
                            }}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <Pager
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            loading={loading}
            onPage={setPage}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
