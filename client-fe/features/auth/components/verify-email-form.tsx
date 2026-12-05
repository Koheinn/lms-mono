"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import * as authApi from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/errors";
import { useAuth } from "../auth-provider";
import { AuthMessage } from "./auth-message";

export function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { isAuthenticated, refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmPending, setConfirmPending] = useState(Boolean(token));

  useEffect(() => {
    if (!token) {
      setConfirmPending(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setConfirmPending(true);
      setError(null);
      try {
        const result = await authApi.confirmEmailVerification(token);
        if (!cancelled) {
          setMessage(result.message || "Email verified successfully.");
          if (isAuthenticated) {
            await refreshUser();
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            getErrorMessage(
              err,
              "This verification link is invalid or has expired.",
            ),
          );
        }
      } finally {
        if (!cancelled) setConfirmPending(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, isAuthenticated, refreshUser]);

  async function requestVerification(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setPending(true);
    try {
      if (isAuthenticated) {
        const result = await authApi.resendEmailVerification();
        setMessage(
          result.message ||
            "If your email still needs verification, a message was sent.",
        );
      } else {
        const result = await authApi.requestEmailVerification(email);
        setMessage(
          result.message ||
            "If an eligible account exists, a verification email was sent.",
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      {confirmPending ? (
        <AuthMessage tone="info">Confirming your email…</AuthMessage>
      ) : null}
      {error ? <AuthMessage>{error}</AuthMessage> : null}
      {message ? <AuthMessage tone="success">{message}</AuthMessage> : null}

      <form className="space-y-4" onSubmit={requestVerification} noValidate>
        {!isAuthenticated ? (
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={pending}
            />
          </div>
        ) : null}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending
            ? "Sending…"
            : isAuthenticated
              ? "Resend verification email"
              : "Send verification email"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-medium text-foreground hover:underline">
          Back to login
        </Link>
      </p>
    </div>
  );
}
