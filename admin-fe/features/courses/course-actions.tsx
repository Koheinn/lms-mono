"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-provider";
import {
  approveAdminCourse,
  archiveAdminCourse,
  rejectAdminCourse,
  type AdminCourse,
} from "@/lib/api/admin-courses";
import { getErrorMessage } from "@/lib/api/errors";

type CourseAction = "approve" | "reject" | "archive";

const REASON_MIN = 10;
const REASON_MAX = 2000;

export function CourseActionButtons({
  course,
  onChanged,
}: {
  course: AdminCourse;
  onChanged: (course: AdminCourse) => void;
}) {
  const { user } = useAuth();
  const [action, setAction] = useState<CourseAction | null>(null);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwnCourse = user?.id === course.instructor.id;
  const canReview = course.status === "PENDING_REVIEW" && !isOwnCourse;
  const canArchive = course.status !== "ARCHIVED" && !isOwnCourse;
  const trimmedReason = reason.trim();
  const reasonValid =
    trimmedReason.length >= REASON_MIN && trimmedReason.length <= REASON_MAX;

  function open(next: CourseAction) {
    setAction(next);
    setReason("");
    setError(null);
  }

  function close() {
    if (pending) return;
    setAction(null);
    setReason("");
    setError(null);
  }

  async function confirm() {
    if (!action) return;
    if (action === "reject" && !reasonValid) return;
    setPending(true);
    setError(null);
    try {
      const updated =
        action === "approve"
          ? await approveAdminCourse(course.id)
          : action === "archive"
            ? await archiveAdminCourse(course.id)
            : await rejectAdminCourse(course.id, trimmedReason);
      onChanged(updated);
      setAction(null);
      setReason("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update this course"));
    } finally {
      setPending(false);
    }
  }

  if (isOwnCourse) {
    return (
      <p className="text-xs text-muted-foreground">
        You cannot review your own course.
      </p>
    );
  }

  if (!canReview && !canArchive) {
    return <span className="text-xs text-muted-foreground">No actions</span>;
  }

  return (
    <>
      <div className="flex flex-wrap justify-end gap-2">
        {canReview ? (
          <>
            <Button size="sm" onClick={() => open("approve")}>
              Approve
            </Button>
            <Button size="sm" variant="outline" onClick={() => open("reject")}>
              Reject
            </Button>
          </>
        ) : null}
        {canArchive ? (
          <Button size="sm" variant="destructive" onClick={() => open("archive")}>
            Archive
          </Button>
        ) : null}
      </div>

      <Dialog open={action !== null} onOpenChange={(open) => { if (!open) close(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === "approve"
                ? "Approve course"
                : action === "archive"
                  ? "Archive course"
                  : "Reject course"}
            </DialogTitle>
            <DialogDescription>
              {course.title} · {course.instructor.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {action === "approve" ? (
              <p className="text-muted-foreground">
                Approval publishes the course. Price stays free for this phase.
              </p>
            ) : null}
            {action === "archive" ? (
              <p className="text-muted-foreground">
                Archiving removes the course from the public catalog. This does not delete enrollments.
              </p>
            ) : null}
            {action === "reject" ? (
              <div className="space-y-2">
                <Label htmlFor={`reject-${course.id}`}>Rejection reason</Label>
                <Textarea
                  id={`reject-${course.id}`}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={4}
                  maxLength={REASON_MAX}
                  disabled={pending}
                  placeholder="Explain what the instructor should change (at least 10 characters)"
                />
                <p className="text-xs text-muted-foreground">
                  {trimmedReason.length}/{REASON_MAX} characters. Minimum {REASON_MIN}.
                </p>
              </div>
            ) : null}
            {error ? (
              <p className="text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={close}>
              Cancel
            </Button>
            <Button
              variant={action === "approve" ? "default" : "destructive"}
              disabled={pending || (action === "reject" && !reasonValid)}
              onClick={() => void confirm()}
            >
              {pending ? "Saving…" : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
