"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/layout/page-header";
import { InlineNotice, PanelMessage } from "@/components/shared/feedback";
import { RoleBadge, UserStatusBadge } from "@/components/shared/status-badge";
import { useAuth } from "@/features/auth/auth-provider";
import { getErrorMessage, isAbortError } from "@/lib/api/errors";
import { getAdminUser, updateFeaturedInstructor, type AdminUser } from "@/lib/api/admin-users";
import { formatDateTime, formatEnumLabel } from "@/lib/format";
import { UserStatusDialog } from "./user-status-dialog";

type StatusAction = "suspend" | "reactivate";

export function UserDetail({ userId }: { userId: string }) {
  const { user: currentUser } = useAuth();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [action, setAction] = useState<StatusAction | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isFeatured, setIsFeatured] = useState(false);
  const [featuredOrder, setFeaturedOrder] = useState("");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [featurePending, setFeaturePending] = useState(false);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const next = await getAdminUser(userId, signal);
        if (signal.aborted) return;
        setUser(next);
        setIsFeatured(next.isFeatured);
        setFeaturedOrder(next.featuredOrder == null ? "" : String(next.featuredOrder));
        setHeadline(next.headline ?? "");
        setBio(next.bio ?? "");
        setAvatarUrl(next.avatarUrl ?? "");
      } catch (err) {
        if (signal.aborted || isAbortError(err)) return;
        setUser(null);
        setError(getErrorMessage(err, "Unable to load this user"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadKey]);

  const isSelf = currentUser?.id === user?.id;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={user?.name ?? "User"}
        description={user?.email ?? "Account details for moderation."}
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Users", href: "/users" },
          { label: user?.name ?? "Detail" },
        ]}
        actions={
          <Button variant="outline" render={<Link href="/users" />}>
            Back to users
          </Button>
        }
      />

      <div className="space-y-4">
        {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
        {message ? <InlineNotice tone="success">{message}</InlineNotice> : null}
        {loading ? <PanelMessage>Loading user…</PanelMessage> : null}
        {!loading && !user && !error ? <PanelMessage>User not found.</PanelMessage> : null}

        {user ? (
          <Card className="shadow-sm">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <CardTitle className="text-base">Account</CardTitle>
                <div className="flex flex-wrap gap-2">
                  <RoleBadge role={user.role} />
                  <UserStatusBadge status={user.status} />
                </div>
              </div>
              {isSelf ? (
                <p className="max-w-xs text-sm text-muted-foreground">
                  You cannot suspend your own account.
                </p>
              ) : user.status === "SUSPENDED" ? (
                <Button onClick={() => setAction("reactivate")}>Reactivate</Button>
              ) : (
                <Button variant="destructive" onClick={() => setAction("suspend")}>
                  Suspend
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field label="Email verified">
                  {user.emailVerifiedAt ? formatDateTime(user.emailVerifiedAt) : "Not verified"}
                </Field>
                <Field label="Password">{user.hasPassword ? "Set" : "Not set"}</Field>
                <Field label="Enrollments">{user.enrollmentCount ?? 0}</Field>
                <Field label="Courses taught">{user.coursesTaughtCount ?? 0}</Field>
                <Field label="Joined">{formatDateTime(user.createdAt)}</Field>
                <Field label="Updated">{formatDateTime(user.updatedAt)}</Field>
                <Field label="Linked providers">
                  {user.linkedProviders && user.linkedProviders.length > 0
                    ? user.linkedProviders
                        .map((provider) => formatEnumLabel(provider.provider))
                        .join(", ")
                    : "None"}
                </Field>
              </dl>
            </CardContent>
          </Card>
        ) : null}

        {user?.role === "INSTRUCTOR" ? (
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Featured instructor</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  setFeaturePending(true);
                  setError(null);
                  setMessage(null);
                  void updateFeaturedInstructor(user.id, {
                    isFeatured,
                    ...(featuredOrder.trim() ? { featuredOrder: Number(featuredOrder) } : {}),
                    headline,
                    bio,
                    avatarUrl,
                  })
                    .then((updated) => {
                      setUser(updated);
                      setMessage(
                        updated.isFeatured
                          ? "Instructor is featured on the public homepage."
                          : "Instructor was removed from the featured list.",
                      );
                    })
                    .catch((err: unknown) => {
                      setError(getErrorMessage(err, "Unable to update featuring"));
                    })
                    .finally(() => setFeaturePending(false));
                }}
              >
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(event) => setIsFeatured(event.target.checked)}
                  />
                  Show on the homepage
                </label>
                <div className="space-y-2">
                  <Label htmlFor="featured-order">Order</Label>
                  <Input
                    id="featured-order"
                    type="number"
                    min={0}
                    value={featuredOrder}
                    onChange={(event) => setFeaturedOrder(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="headline">Headline</Label>
                  <Input id="headline" value={headline} maxLength={160} onChange={(event) => setHeadline(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bio">Bio</Label>
                  <Textarea id="bio" value={bio} maxLength={4000} onChange={(event) => setBio(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="avatar">Avatar URL</Label>
                  <Input id="avatar" value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} />
                </div>
                <Button type="submit" disabled={featurePending}>
                  {featurePending ? "Saving…" : "Save featured profile"}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}
      </div>

      <UserStatusDialog
        user={user}
        action={action}
        open={action !== null}
        onOpenChange={(open) => {
          if (!open) setAction(null);
        }}
        onCompleted={(updated) => {
          setUser(updated);
          setMessage(
            updated.status === "SUSPENDED"
              ? "Account suspended. Existing sessions were revoked."
              : "Account reactivated. Existing access tokens were revoked.",
          );
          setReloadKey((value) => value + 1);
        }}
      />
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}
