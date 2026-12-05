"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import * as authApi from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/errors";
import type { LinkedProvider, SessionInfo, UserProfile } from "@/lib/api/types";
import { useAuth } from "../auth-provider";
import { AuthMessage } from "./auth-message";

export function SecurityPanel({ app = "client" }: { app?: "admin" | "client" }) {
  const { refreshProfile, logoutAll } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [reauthPassword, setReauthPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextProfile, nextSessions] = await Promise.all([
        refreshProfile(),
        authApi.listSessions(),
      ]);
      setProfile(nextProfile);
      setSessions(nextSessions);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load security settings"));
    } finally {
      setLoading(false);
    }
  }, [refreshProfile]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onReauth(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      await authApi.reauthenticate(reauthPassword);
      setReauthPassword("");
      setMessage("Recent authentication confirmed. You can link or unlink providers.");
    } catch (err) {
      setError(getErrorMessage(err, "Reauthentication failed"));
    } finally {
      setPending(false);
    }
  }

  async function onChangePassword(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const result = await authApi.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setMessage(result.message || "Password changed.");
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  async function onLink(provider: "google" | "facebook") {
    setPending(true);
    setError(null);
    try {
      const { authorizationUrl } = await authApi.beginOAuthLink(provider, app);
      window.location.assign(authorizationUrl);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to start account linking"));
      setPending(false);
    }
  }

  async function onUnlink(provider: LinkedProvider["provider"]) {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const result = await authApi.unlinkOAuthProvider(
        authApi.providerPath(provider),
      );
      setMessage(result.message);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading security settings…</p>;
  }

  const linked = new Set(profile?.linkedProviders.map((p) => p.provider) ?? []);

  return (
    <div className="space-y-8">
      {error ? <AuthMessage>{error}</AuthMessage> : null}
      {message ? <AuthMessage tone="success">{message}</AuthMessage> : null}

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Confirm recent authentication</h2>
        <p className="text-sm text-muted-foreground">
          Linking or unlinking social accounts requires a recent password confirmation.
        </p>
        {profile?.hasPassword ? (
          <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={onReauth}>
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor="reauth">Current password</Label>
              <Input
                id="reauth"
                type="password"
                autoComplete="current-password"
                value={reauthPassword}
                onChange={(e) => setReauthPassword(e.target.value)}
                disabled={pending}
              />
            </div>
            <Button type="submit" disabled={pending || !reauthPassword}>
              Confirm
            </Button>
          </form>
        ) : (
          <AuthMessage tone="info">
            OAuth-only accounts receive a recent-auth cookie at login. Sign out and
            sign back in if linking fails with a reauthentication error.
          </AuthMessage>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Linked providers</h2>
        <ul className="space-y-2 text-sm">
          {(["GOOGLE", "FACEBOOK"] as const).map((provider) => {
            const isLinked = linked.has(provider);
            return (
              <li
                key={provider}
                className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
              >
                <span>
                  {provider === "GOOGLE" ? "Google" : "Facebook"}
                  <span className="ml-2 text-muted-foreground">
                    {isLinked ? "Linked" : "Not linked"}
                  </span>
                </span>
                {isLinked ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() => void onUnlink(provider)}
                  >
                    Unlink
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={pending}
                    onClick={() => void onLink(provider === "GOOGLE" ? "google" : "facebook")}
                  >
                    Link
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {profile?.hasPassword ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Change password</h2>
          <form className="space-y-3" onSubmit={onChangePassword}>
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current password</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={pending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">New password</Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={pending}
              />
            </div>
            <Button type="submit" disabled={pending}>
              Update password
            </Button>
          </form>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Active sessions</h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              setError(null);
              try {
                const result = await authApi.revokeOtherSessions();
                setMessage(`Revoked ${result.revokedCount} other session(s).`);
                await load();
              } catch (err) {
                setError(getErrorMessage(err));
              } finally {
                setPending(false);
              }
            }}
          >
            Revoke other sessions
          </Button>
        </div>
        <ul className="space-y-2 text-sm">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
            >
              <div>
                <p className="font-medium">
                  {session.current ? "This device" : "Other session"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Created {new Date(session.createdAt).toLocaleString()} · Expires{" "}
                  {new Date(session.expiresAt).toLocaleString()}
                </p>
              </div>
              {!session.current ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={async () => {
                    setPending(true);
                    try {
                      await authApi.revokeSession(session.id);
                      await load();
                    } catch (err) {
                      setError(getErrorMessage(err));
                    } finally {
                      setPending(false);
                    }
                  }}
                >
                  Revoke
                </Button>
              ) : null}
            </li>
          ))}
          {sessions.length === 0 ? (
            <li className="text-muted-foreground">No active sessions found.</li>
          ) : null}
        </ul>
        <Button
          type="button"
          variant="destructive"
          disabled={pending}
          onClick={async () => {
            await logoutAll();
            window.location.assign("/login");
          }}
        >
          Log out everywhere
        </Button>
      </section>
    </div>
  );
}
