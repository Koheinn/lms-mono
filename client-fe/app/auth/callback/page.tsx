"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { useAuth } from "@/features/auth/auth-provider";

function OAuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();
  const [message, setMessage] = useState("Finishing sign-in…");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const linked = searchParams.get("oauth") === "linked";
      await refreshUser();
      if (cancelled) return;
      if (linked) {
        setMessage("Provider linked successfully.");
        router.replace("/profile/security");
        return;
      }
      setMessage("Signed in successfully.");
      router.replace("/profile");
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshUser, router, searchParams]);

  return <AuthMessage tone="info">{message}</AuthMessage>;
}

export default function AuthCallbackPage() {
  return (
    <AuthCard title="Authentication" description="Completing your request.">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
        <OAuthCallbackInner />
      </Suspense>
    </AuthCard>
  );
}
