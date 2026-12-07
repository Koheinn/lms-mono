"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import { PageShell } from "@/features/shared/page-shell";
import { PaginationBar } from "@/features/shared/pagination-bar";
import { EmptyState, StatusBlock } from "@/features/shared/status-block";
import {
  listInstructorEnrollments,
  type EnrollmentDto,
  type EnrollmentStatus,
} from "@/lib/api/enrollments";
import { getErrorMessage } from "@/lib/api/errors";
import { getInstructorCourse } from "@/lib/api/instructor-courses";
import { formatDate, isAbortError, labelize } from "@/lib/catalog/display";

const STATUSES: Array<{ value: "" | EnrollmentStatus; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

export function InstructorEnrollments() {
  const params = useParams<{ courseId: string }>();
  const courseId = params.courseId;
  const [title, setTitle] = useState("Enrollments");
  const [status, setStatus] = useState<"" | EnrollmentStatus>("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [items, setItems] = useState<EnrollmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [course, result] = await Promise.all([
          getInstructorCourse(courseId, signal),
          listInstructorEnrollments(
            courseId,
            { status: status || undefined, page, pageSize: 20, order: "desc" },
            signal,
          ),
        ]);
        if (signal.aborted) return;
        setTitle(course.title);
        setItems(result.data);
        setTotalPages(result.meta?.totalPages ?? 1);
        setTotalItems(result.meta?.totalItems ?? result.data.length);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load enrollments"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [courseId, page, status],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <PageShell
      title="Enrollments"
      description={`${title}${loading ? "" : ` · ${totalItems} learner${totalItems === 1 ? "" : "s"}`}`}
    >
      <InstructorNav courseId={courseId} />
      <div className="mb-4 max-w-xs space-y-2">
        <Label htmlFor="enrollment-status">Status</Label>
        <NativeSelect
          id="enrollment-status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as "" | EnrollmentStatus);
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
          <EmptyState title="No learners matched this filter" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Learner</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Enrolled</th>
                  <th className="px-4 py-3 font-medium">Completed</th>
                </tr>
              </thead>
              <tbody>
                {items.map((enrollment) => (
                  <tr key={enrollment.id} className="border-t">
                    <td className="px-4 py-3 font-medium">{enrollment.student?.name ?? "Learner"}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {enrollment.student?.email ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={enrollment.status === "COMPLETED" ? "default" : "secondary"}>
                        {labelize(enrollment.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{formatDate(enrollment.enrolledAt)}</td>
                    <td className="px-4 py-3">{formatDate(enrollment.completedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar page={page} totalPages={totalPages} onPage={setPage} />
      </StatusBlock>
    </PageShell>
  );
}
