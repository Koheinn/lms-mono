import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthMessage } from "@/features/auth/components/auth-message";

export const metadata: Metadata = {
  title: "Authentication error",
};

export default function AdminAuthErrorPage() {
  return (
    <AuthCard title="Authentication failed">
      <div className="space-y-4">
        <AuthMessage>
          Social sign-in or linking failed. Try again or use email and password.
        </AuthMessage>
        <Button render={<Link href="/login" />}>Back to login</Button>
      </div>
    </AuthCard>
  );
}
