"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import * as authApi from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/errors";
import type { UserProfile } from "@/lib/api/types";
import { useAuth } from "../auth-provider";
import { AuthMessage } from "./auth-message";

export function ProfilePanel() {
  const { refreshProfile, logout } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const next = await refreshProfile();
      if (!cancelled && next) {
        setProfile(next);
        setName(next.name);
        setHeadline(next.headline ?? "");
        setBio(next.bio ?? "");
        setAvatarUrl(next.avatarUrl ?? "");
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshProfile]);

  async function onSave(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setPending(true);
    try {
      const next = await authApi.updateProfile({
        name,
        ...(profile?.role === "INSTRUCTOR" || profile?.role === "ADMIN"
          ? { headline, bio, avatarUrl }
          : {}),
      });
      setProfile(next);
      setMessage("Profile updated.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading profile…</p>;
  }

  if (!profile) {
    return <AuthMessage>Unable to load your profile.</AuthMessage>;
  }

  return (
    <div className="space-y-6">
      {error ? <AuthMessage>{error}</AuthMessage> : null}
      {message ? <AuthMessage tone="success">{message}</AuthMessage> : null}

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Email</dt>
          <dd className="font-medium">{profile.email}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Role</dt>
          <dd className="font-medium capitalize">{profile.role.toLowerCase()}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Email verification</dt>
          <dd className="font-medium">
            {profile.emailVerifiedAt ? "Verified" : "Not verified"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Password</dt>
          <dd className="font-medium">
            {profile.hasPassword ? "Set" : "OAuth only"}
          </dd>
        </div>
      </dl>

      {!profile.emailVerifiedAt ? (
        <AuthMessage tone="info">
          Your email is not verified yet.{" "}
          <Link href="/verify-email" className="underline">
            Verify email
          </Link>
        </AuthMessage>
      ) : null}

      <form className="space-y-4" onSubmit={onSave}>
        <div className="space-y-2">
          <Label htmlFor="name">Display name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            disabled={pending}
          />
        </div>
        {profile.role === "INSTRUCTOR" || profile.role === "ADMIN" ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="headline">Headline</Label>
              <Input
                id="headline"
                value={headline}
                maxLength={160}
                disabled={pending}
                onChange={(event) => setHeadline(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                value={bio}
                maxLength={4000}
                disabled={pending}
                onChange={(event) => setBio(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="avatar">Avatar URL</Label>
              <Input
                id="avatar"
                value={avatarUrl}
                disabled={pending}
                onChange={(event) => setAvatarUrl(event.target.value)}
              />
            </div>
          </>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
          {profile.role === "STUDENT" ? (
            <Button type="button" variant="outline" render={<Link href="/instructor/apply" />}>
              Become an instructor
            </Button>
          ) : null}
          <Button type="button" variant="outline" render={<Link href="/profile/security" />}>
            Security settings
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={async () => {
              await logout();
              window.location.assign("/login");
            }}
          >
            Log out
          </Button>
        </div>
      </form>
    </div>
  );
}
