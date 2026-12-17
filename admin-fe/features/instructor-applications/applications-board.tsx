"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ApplicationStatusBadge } from "@/components/shared/status-badge";
import { getErrorMessage } from "@/lib/api/errors";
import {
  approveInstructorApplication,
  listInstructorApplications,
  rejectInstructorApplication,
  type ApplicationStatus,
  type InstructorApplication,
} from "@/lib/api/instructor-applications";

type ReviewAction = "approve" | "reject";
type StatusFilter = ApplicationStatus | "ALL";

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString();
}

export function ApplicationsBoard() {
  const [tab, setTab] = useState<StatusFilter>("PENDING");
  const [page, setPage] = useState(1);
  const [apps, setApps] = useState<InstructorApplication[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [selected, setSelected] = useState<InstructorApplication | null>(null);
  const [action, setAction] = useState<ReviewAction | null>(null);
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listInstructorApplications({
        status: tab === "ALL" ? undefined : tab,
        page,
        pageSize: 10,
      });
      setApps(result.data);
      setTotalPages(result.meta?.totalPages ?? 1);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load applications"));
      setApps([]);
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  useEffect(() => {
    void load();
  }, [load]);

  function openReview(app: InstructorApplication, nextAction: ReviewAction) {
    setSelected(app);
    setAction(nextAction);
    setNotes("");
    setMessage(null);
  }

  function openDetails(app: InstructorApplication) {
    setSelected(app);
    setAction(null);
    setNotes("");
  }

  function closeDialog() {
    setSelected(null);
    setAction(null);
    setNotes("");
  }

  async function confirmReview() {
    if (!selected || !action) return;
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      if (action === "approve") {
        await approveInstructorApplication(selected.id);
        setMessage("Application approved. Applicant is now an instructor.");
      } else {
        await rejectInstructorApplication(
          selected.id,
          notes.trim() || undefined,
        );
        setMessage("Application rejected. Applicant remains a student.");
      }
      closeDialog();
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-800"
          role="status"
        >
          {message}
        </p>
      ) : null}

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab((value as StatusFilter | null) ?? "PENDING");
          setPage(1);
        }}
      >
        <TabsList className="flex h-auto flex-wrap gap-1">
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="APPROVED">Approved</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          <TabsTrigger value="ALL">All</TabsTrigger>
        </TabsList>
        <TabsContent value={tab} className="mt-4 space-y-3">
          {loading ? (
            <Card className="shadow-sm">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Loading applications…
              </CardContent>
            </Card>
          ) : apps.length === 0 ? (
            <Card className="shadow-sm">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No applications in this state.
              </CardContent>
            </Card>
          ) : (
            apps.map((app) => (
              <Card key={app.id} className="shadow-sm">
                <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">
                        {app.applicant?.name ?? "Applicant"}
                      </CardTitle>
                      <ApplicationStatusBadge status={app.status} />
                    </div>
                    <CardDescription>
                      {app.applicant?.email ?? "—"} · submitted{" "}
                      {formatDateTime(app.createdAt)}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => openDetails(app)}>
                      View details
                    </Button>
                    {app.status === "PENDING" ? (
                      <>
                        <Button onClick={() => openReview(app, "approve")}>
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => openReview(app, "reject")}
                        >
                          Reject
                        </Button>
                      </>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div>
                    <p className="font-medium">Specialty</p>
                    <p className="text-muted-foreground">
                      {app.specialty || "—"} · {app.yearsExperience} years
                      {app.phone ? ` · ${app.phone}` : ""}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium">Qualifications</p>
                    <p className="text-muted-foreground">{app.qualifications}</p>
                  </div>
                  <div>
                    <p className="font-medium">Experience</p>
                    <p className="line-clamp-2 text-muted-foreground">
                      {app.experience}
                    </p>
                  </div>
                  {app.reviewedAt ? (
                    <p className="text-xs text-muted-foreground">
                      Reviewed on {formatDateTime(app.reviewedAt)}
                      {app.reviewNotes ? ` · ${app.reviewNotes}` : ""}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Page {page} of {totalPages}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      </div>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
      >
        <DialogContent className="max-w-lg">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {action
                    ? `${action === "approve" ? "Approve" : "Reject"} application`
                    : "Application details"}
                </DialogTitle>
                <DialogDescription>
                  {selected.applicant?.name} · {selected.applicant?.email}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-sm">
                <div>
                  <p className="font-medium">Specialty</p>
                  <p className="text-muted-foreground">
                    {selected.specialty || "—"} · {selected.yearsExperience} years
                  </p>
                </div>
                {selected.phone ? (
                  <div>
                    <p className="font-medium">Phone</p>
                    <p className="text-muted-foreground">{selected.phone}</p>
                  </div>
                ) : null}
                {selected.portfolioUrl ? (
                  <div>
                    <p className="font-medium">Portfolio</p>
                    <p className="break-all text-muted-foreground">{selected.portfolioUrl}</p>
                  </div>
                ) : null}
                {selected.linkedInUrl ? (
                  <div>
                    <p className="font-medium">LinkedIn</p>
                    <p className="break-all text-muted-foreground">{selected.linkedInUrl}</p>
                  </div>
                ) : null}
                <div>
                  <p className="font-medium">Qualifications</p>
                  <p className="text-muted-foreground">{selected.qualifications}</p>
                </div>
                <div>
                  <p className="font-medium">Experience</p>
                  <p className="text-muted-foreground">{selected.experience}</p>
                </div>
                <div>
                  <p className="font-medium">Motivation</p>
                  <p className="text-muted-foreground">{selected.motivation}</p>
                </div>
                {selected.reviewNotes ? (
                  <div>
                    <p className="font-medium">Existing review notes</p>
                    <p className="text-muted-foreground">{selected.reviewNotes}</p>
                  </div>
                ) : null}
                {action === "reject" ? (
                  <div className="space-y-2">
                    <Label htmlFor="review-notes">Review notes</Label>
                    <Textarea
                      id="review-notes"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Optional notes for the applicant / audit trail"
                      rows={4}
                      disabled={pending}
                    />
                  </div>
                ) : null}
                {action === "approve" ? (
                  <p className="text-xs text-muted-foreground">
                    Approval assigns the instructor role in NestJS. This cannot be
                    undone from this screen.
                  </p>
                ) : null}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={closeDialog} disabled={pending}>
                  Close
                </Button>
                {action ? (
                  <Button
                    variant={action === "reject" ? "destructive" : "default"}
                    onClick={() => void confirmReview()}
                    disabled={pending}
                  >
                    {pending
                      ? "Saving…"
                      : `Confirm ${action}`}
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
