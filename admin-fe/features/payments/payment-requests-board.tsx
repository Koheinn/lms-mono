"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { InlineNotice } from "@/components/shared/feedback";
import { getErrorMessage } from "@/lib/api/errors";
import {
  approvePaymentRequest,
  assignEnrollment,
  listPaymentRequests,
  rejectPaymentRequest,
  type PaymentRequest,
  type PaymentRequestStatus,
} from "@/lib/api/payments";

type StatusFilter = PaymentRequestStatus | "ALL";
type ReviewAction = "approve" | "reject";

export function PaymentRequestsBoard() {
  const [tab, setTab] = useState<StatusFilter>("PENDING");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<PaymentRequest[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<PaymentRequest | null>(null);
  const [action, setAction] = useState<ReviewAction | null>(null);
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [studentEmail, setStudentEmail] = useState("");
  const [courseId, setCourseId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listPaymentRequests({
        status: tab === "ALL" ? undefined : tab,
        page,
        pageSize: 10,
      });
      setRows(result.data);
      setTotalPages(result.meta?.totalPages ?? 1);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load payment requests"));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmReview() {
    if (!selected || !action) return;
    setPending(true);
    setError(null);
    try {
      if (action === "approve") {
        await approvePaymentRequest(selected.id);
        setMessage("Payment approved and the student was enrolled.");
      } else {
        await rejectPaymentRequest(selected.id, notes.trim() || undefined);
        setMessage("Payment request rejected.");
      }
      setSelected(null);
      setAction(null);
      setNotes("");
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  async function onAssign(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setPending(true);
    try {
      await assignEnrollment({
        studentEmail: studentEmail.trim(),
        courseId: courseId.trim(),
      });
      setMessage("Enrollment assigned without a payment.");
      setStudentEmail("");
      setCourseId("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to assign enrollment"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
      {message ? <InlineNotice tone="success">{message}</InlineNotice> : null}

      <form className="grid gap-3 rounded-xl border bg-card p-4 shadow-sm md:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => void onAssign(event)}>
        <div className="space-y-2">
          <Label htmlFor="assign-email">Student email</Label>
          <Input id="assign-email" type="email" value={studentEmail} onChange={(event) => setStudentEmail(event.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="assign-course">Course id</Label>
          <Input id="assign-course" value={courseId} onChange={(event) => setCourseId(event.target.value)} required />
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={pending}>Assign enrollment</Button>
        </div>
      </form>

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
            <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Loading payments…</CardContent></Card>
          ) : rows.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No payment requests in this state.</CardContent></Card>
          ) : (
            rows.map((row) => (
              <Card key={row.id} className="shadow-sm">
                <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <CardTitle className="text-base">{row.student?.name ?? "Student"} · {row.amount}</CardTitle>
                    <CardDescription>
                      {row.student?.email ?? row.studentId} · {row.course?.title ?? row.courseId} · {row.status.toLowerCase()}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => { setSelected(row); setAction(null); }}>View</Button>
                    {row.status === "PENDING" ? (
                      <>
                        <Button onClick={() => { setSelected(row); setAction("approve"); setNotes(""); }}>Approve</Button>
                        <Button variant="outline" onClick={() => { setSelected(row); setAction("reject"); setNotes(""); }}>Reject</Button>
                      </>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  {row.transactionNote ? <p>Note: {row.transactionNote}</p> : null}
                  {isImageSrc(row.screenshotUrl) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={row.screenshotUrl} alt="KPay screenshot" className="max-h-48 rounded-lg border object-contain" />
                  ) : (
                    <p className="break-all">{row.screenshotUrl}</p>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Page {page} of {totalPages}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </div>
      </div>

      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) { setSelected(null); setAction(null); } }}>
        <DialogContent className="max-w-lg">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{action ? `${action === "approve" ? "Approve" : "Reject"} payment` : "Payment request"}</DialogTitle>
                <DialogDescription>
                  {selected.student?.email} · {selected.course?.title} · {selected.amount}
                </DialogDescription>
              </DialogHeader>
              {isImageSrc(selected.screenshotUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={selected.screenshotUrl} alt="KPay screenshot" className="max-h-64 rounded-lg border object-contain" />
              ) : null}
              {action === "approve" ? (
                <p className="text-sm text-muted-foreground">Approval enrolls the student and records you as the assigner.</p>
              ) : null}
              {action === "reject" ? (
                <div className="space-y-2">
                  <Label htmlFor="payment-notes">Review notes</Label>
                  <Textarea id="payment-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} />
                </div>
              ) : null}
              <DialogFooter>
                <Button variant="outline" onClick={() => { setSelected(null); setAction(null); }} disabled={pending}>Close</Button>
                {action ? (
                  <Button variant={action === "reject" ? "destructive" : "default"} disabled={pending} onClick={() => void confirmReview()}>
                    {pending ? "Saving…" : "Confirm"}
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

function isImageSrc(value: string): boolean {
  return value.startsWith("data:image/") || value.startsWith("https://");
}
