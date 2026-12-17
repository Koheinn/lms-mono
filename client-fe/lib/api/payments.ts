import { apiRequest } from "./client";

export type PaymentRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export type PaymentRequest = {
  id: string;
  studentId: string;
  courseId: string;
  amount: string;
  screenshotUrl: string;
  transactionNote: string | null;
  status: PaymentRequestStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
  course?: { id: string; title: string; slug: string };
  enrollmentId?: string | null;
};

export function listMyPaymentRequests(signal?: AbortSignal): Promise<PaymentRequest[]> {
  return apiRequest<PaymentRequest[]>("/payment-requests/me", { signal });
}

export function createPaymentRequest(input: {
  courseId: string;
  screenshotUrl: string;
  transactionNote?: string;
}): Promise<PaymentRequest> {
  return apiRequest<PaymentRequest>("/payment-requests", {
    method: "POST",
    body: input,
  });
}
