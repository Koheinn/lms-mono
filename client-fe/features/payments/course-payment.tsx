"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AuthMessage } from "@/features/auth/components/auth-message";
import {
  createPaymentRequest,
  listMyPaymentRequests,
  type PaymentRequest,
} from "@/lib/api/payments";
import { getErrorMessage } from "@/lib/api/errors";
import { isSafeHttpUrl } from "@/lib/catalog/display";

const MAX_FILE_BYTES = 1_000_000;

export function CoursePayment({
  courseId,
  amountLabel,
  hint,
  verified,
}: {
  courseId: string;
  amountLabel: string;
  hint: string | null;
  verified: boolean;
}) {
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void listMyPaymentRequests(controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setRequests(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRequests([]);
      });
    return () => controller.abort();
  }, [courseId]);

  const latest = requests.find((request) => request.courseId === courseId) ?? null;
  const blocked = latest?.status === "PENDING" || latest?.status === "APPROVED";

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose a PNG, JPEG, WEBP, or GIF screenshot.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("Screenshot must be 1MB or smaller so the data URL stays within the limit.");
      return;
    }
    const dataUrl = await readFile(file);
    if (!dataUrl.startsWith("data:image/")) {
      setError("Could not read that image.");
      return;
    }
    setScreenshotUrl(dataUrl);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const url = screenshotUrl.trim();
    if (!url.startsWith("data:image/") && !url.startsWith("https://")) {
      setError("Provide an https screenshot URL or choose an image file.");
      return;
    }
    setPending(true);
    try {
      const created = await createPaymentRequest({
        courseId,
        screenshotUrl: url,
        ...(note.trim() ? { transactionNote: note.trim() } : {}),
      });
      setRequests((current) => [created, ...current]);
      setMessage("Payment submitted. An administrator will review the screenshot.");
      setNote("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to submit the payment"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-muted/40 p-3 text-sm">
        <p className="font-medium">Pay {amountLabel} with KPay</p>
        <p className="mt-1 text-muted-foreground">
          Send the course price to {hint || "the account in your course instructions"}, then submit a screenshot of the transfer. Enrollment starts after an admin approves it.
        </p>
      </div>
      {latest ? (
        <p className="text-sm">
          Latest request: <span className="font-medium">{latest.status.toLowerCase()}</span>
          {latest.reviewNotes ? ` — ${latest.reviewNotes}` : ""}
        </p>
      ) : null}
      {error ? <AuthMessage>{error}</AuthMessage> : null}
      {message ? <AuthMessage tone="success">{message}</AuthMessage> : null}
      {blocked ? (
        <p className="text-sm text-muted-foreground">
          {latest?.status === "APPROVED"
            ? "This payment was approved. Refresh if the course has not opened yet."
            : "Your screenshot is waiting for review. You can submit again if it is rejected."}
        </p>
      ) : (
        <form className="space-y-3" onSubmit={(event) => void onSubmit(event)}>
          <div className="space-y-2">
            <Label htmlFor="kpay-file">Screenshot file</Label>
            <Input
              id="kpay-file"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={pending || !verified}
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kpay-url">Or https screenshot URL</Label>
            <Input
              id="kpay-url"
              value={screenshotUrl.startsWith("data:") ? "" : screenshotUrl}
              placeholder="https://"
              disabled={pending || !verified}
              onChange={(event) => setScreenshotUrl(event.target.value)}
            />
            {screenshotUrl.startsWith("data:image/") ? (
              <p className="text-xs text-muted-foreground">Image file attached.</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="kpay-note">Transaction note</Label>
            <Textarea
              id="kpay-note"
              value={note}
              maxLength={500}
              rows={2}
              disabled={pending || !verified}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          {previewable(screenshotUrl) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={screenshotUrl} alt="Payment screenshot preview" className="max-h-40 rounded-lg border object-contain" />
          ) : null}
          <Button className="w-full" type="submit" disabled={pending || !verified}>
            {pending ? "Submitting…" : "Submit payment proof"}
          </Button>
        </form>
      )}
    </div>
  );
}

function previewable(value: string): boolean {
  return value.startsWith("data:image/") || isSafeHttpUrl(value);
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Unable to read the screenshot"));
    reader.readAsDataURL(file);
  });
}
