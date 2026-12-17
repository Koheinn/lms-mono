import { apiRequest, apiRequestWithMeta, type PaginationMeta } from "./client";
import { withQuery } from "./query";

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
  student?: { id: string; name: string; email: string };
  course?: { id: string; title: string; slug: string };
  enrollmentId?: string | null;
};

export function listPaymentRequests(input?: {
  status?: PaymentRequestStatus;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}): Promise<{ data: PaymentRequest[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<PaymentRequest[]>(
    withQuery("/admin/payment-requests", {
      status: input?.status,
      page: input?.page,
      pageSize: input?.pageSize,
    }),
    { signal: input?.signal },
  );
}

export function approvePaymentRequest(id: string): Promise<PaymentRequest> {
  return apiRequest<PaymentRequest>(`/admin/payment-requests/${id}/approve`, {
    method: "POST",
  });
}

export function rejectPaymentRequest(id: string, reviewNotes?: string): Promise<PaymentRequest> {
  return apiRequest<PaymentRequest>(`/admin/payment-requests/${id}/reject`, {
    method: "POST",
    body: reviewNotes ? { reviewNotes } : {},
  });
}

export function assignEnrollment(input: {
  studentId?: string;
  studentEmail?: string;
  courseId: string;
}): Promise<{ id: string; studentId: string; courseId: string }> {
  return apiRequest(`/admin/enrollments/assign`, { method: "POST", body: input });
}
