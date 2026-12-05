"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import * as authApi from "@/lib/api/auth";
import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { useAuth } from "@/features/auth/auth-provider";

function AdminOAuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser, setUser } = useAuth();
  const [message, setMessage] = useState("Finishing sign-in…");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const linked = searchParams.get("oauth") === "linked";
      const user = await refreshUser();
      if (cancelled) return;

      if (linked) {
        setMessage("Provider linked successfully.");
        router.replace("/profile/security");
        return;
      }

      if (!user) {
        setError("Sign-in did not establish a session.");
        return;
      }

      if (user.role !== "ADMIN") {
        await authApi.logout();
        setUser(null);
        setError("This console is restricted to administrator accounts.");
        return;
      }

      setMessage("Signed in successfully.");
      router.replace("/");
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshUser, router, searchParams, setUser]);

  return (
    <div className="space-y-3">
      {error ? <AuthMessage>{error}</AuthMessage> : (
        <AuthMessage tone="info">{message}</AuthMessage>
      )}
    </div>
  );
}

export default function AdminAuthCallbackPage() {
  return (
    <AuthCard title="Authentication" description="Completing your admin sign-in.">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
        <AdminOAuthCallbackInner />
      </Suspense>
    </AuthCard>
  );
}
