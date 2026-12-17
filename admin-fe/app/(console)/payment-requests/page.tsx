import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { PaymentRequestsBoard } from "@/features/payments/payment-requests-board";

export const metadata: Metadata = {
  title: "Payment requests",
};

export default function PaymentRequestsPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Payment requests"
        description="Review KPay screenshots. Approving a request enrolls the student. You can also assign a course without a payment."
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Payment requests" },
        ]}
      />
      <PaymentRequestsBoard />
    </div>
  );
}
