"use client";

import Link from "next/link";
import { useAuth } from "@/features/auth/auth-provider";
import { AuthMessage } from "@/features/auth/components/auth-message";

export function VerifiedEmailNotice() {
  const { user } = useAuth();
  if (!user || user.emailVerifiedAt) return null;
  return (
    <AuthMessage tone="info">
      Verify your email before enrolling, completing lessons, or changing courses.{" "}
      <Link href="/verify-email" className="font-medium underline underline-offset-4">
        Verify email
      </Link>
    </AuthMessage>
  );
}
