import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthMessage } from "@/features/auth/components/auth-message";

export const metadata: Metadata = {
  title: "Unauthorized",
};

export default function UnauthorizedPage() {
  return (
    <AuthCard
      title="Admin access required"
      description="Your signed-in account does not have the administrator role."
    >
      <div className="space-y-4">
        <AuthMessage>
          Frontend route checks are for UX only. NestJS still enforces
          authorization on every protected API call.
        </AuthMessage>
        <Button render={<Link href="/login" />}>Back to admin login</Button>
      </div>
    </AuthCard>
  );
}
