"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import * as authApi from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/errors";
import { useAuth } from "../auth-provider";
import { AuthMessage } from "./auth-message";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const oauthError = searchParams.get("error");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const user = await authApi.loginWithPassword({ email, password });
      setUser(user);
      if (user.role !== "ADMIN") {
        await authApi.logout();
        setUser(null);
        setError("This console is restricted to administrator accounts.");
        return;
      }
      router.replace("/");
    } catch (err) {
      setError(getErrorMessage(err, "Invalid email or password"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <AuthMessage tone="info">
        There is no public admin registration. Administrator accounts are
        provisioned out of band.
      </AuthMessage>
      {oauthError ? (
        <AuthMessage>
          Social sign-in could not be completed. Try again or use email and
          password.
        </AuthMessage>
      ) : null}
      {error ? <AuthMessage>{error}</AuthMessage> : null}

      <form className="space-y-4" onSubmit={onSubmit} noValidate>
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
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={pending}
          />
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in to admin"}
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => authApi.startOAuthLogin("google", "admin")}
        >
          Google
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => authApi.startOAuthLogin("facebook", "admin")}
        >
          Facebook
        </Button>
      </div>
    </div>
  );
}
