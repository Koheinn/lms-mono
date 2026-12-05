"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import * as authApi from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/errors";
import { AuthMessage } from "./auth-message";

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setPending(true);
    try {
      await authApi.registerStudent({ name, email, password });
      try {
        await authApi.requestEmailVerification(email);
      } catch {
        // Registration succeeded; verification email is best-effort.
      }
      setInfo(
        "Account created. Check your email for a verification link if one was sent, then sign in.",
      );
      router.push(`/login?registered=1`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create account"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <AuthMessage tone="info">
        Public registration creates a student account only. Instructor access
        requires a separate admin-reviewed application later.
      </AuthMessage>
      {error ? <AuthMessage>{error}</AuthMessage> : null}
      {info ? <AuthMessage tone="success">{info}</AuthMessage> : null}

      <form className="space-y-4" onSubmit={onSubmit} noValidate>
        <div className="space-y-2">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            autoComplete="name"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={pending}
          />
        </div>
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
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={pending}
          />
          <p className="text-xs text-muted-foreground">
            At least 8 characters with uppercase, lowercase, and a number.
          </p>
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Creating account…" : "Create student account"}
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-2 text-muted-foreground">Or sign up with</span>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => authApi.startOAuthLogin("google", "client")}
        >
          Google
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => authApi.startOAuthLogin("facebook", "client")}
        >
          Facebook
        </Button>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-foreground hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
