"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { InlineNotice, Pager, PanelMessage } from "@/components/shared/feedback";
import { RoleBadge, UserStatusBadge } from "@/components/shared/status-badge";
import { useAuth } from "@/features/auth/auth-provider";
import { getErrorMessage, isAbortError } from "@/lib/api/errors";
import { listAdminUsers, updateFeaturedInstructor, type AdminUser } from "@/lib/api/admin-users";
import type { UserAccountStatus, UserRole } from "@/lib/api/types";
import { formatDate, initials } from "@/lib/format";
import { UserStatusDialog } from "./user-status-dialog";

const PAGE_SIZE = 10;

type RoleFilter = UserRole | "ALL";
type StatusFilter = UserAccountStatus | "ALL";
type StatusAction = "suspend" | "reactivate";

export function UsersTable({ initialRole = "ALL" }: { initialRole?: RoleFilter }) {
  const { user: currentUser } = useAuth();
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<RoleFilter>(initialRole);
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [action, setAction] = useState<StatusAction | null>(null);
  const [featureId, setFeatureId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(draftQuery.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftQuery]);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await listAdminUsers({
          q: query || undefined,
          role: role === "ALL" ? undefined : role,
          status: status === "ALL" ? undefined : status,
          page,
          pageSize: PAGE_SIZE,
          signal,
        });
        if (signal.aborted) return;
        setUsers(result.data);
        setTotalPages(result.meta?.totalPages ?? 1);
        setTotalItems(result.meta?.totalItems ?? result.data.length);
      } catch (err) {
        if (signal.aborted || isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load users"));
        setUsers([]);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [page, query, role, status],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadKey]);

  function openAction(user: AdminUser, next: StatusAction) {
    if (currentUser?.id === user.id) return;
    setTarget(user);
    setAction(next);
    setMessage(null);
  }

  return (
    <div className="space-y-4">
      {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
      {message ? <InlineNotice tone="success">{message}</InlineNotice> : null}
      <p className="text-sm text-muted-foreground">
        You cannot suspend your own account. That action stays disabled on your row.
      </p>

      <div className="grid gap-3 rounded-xl border bg-card p-4 shadow-sm md:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="user-search">Search</Label>
          <Input
            id="user-search"
            value={draftQuery}
            onChange={(event) => setDraftQuery(event.target.value)}
            placeholder="Name or email"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role-filter">Role</Label>
          <Select
            value={role}
            onValueChange={(value) => {
              setRole((value as RoleFilter | null) ?? "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger id="role-filter" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All roles</SelectItem>
              <SelectItem value="STUDENT">Student</SelectItem>
              <SelectItem value="INSTRUCTOR">Instructor</SelectItem>
              <SelectItem value="ADMIN">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="status-filter">Status</Label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus((value as StatusFilter | null) ?? "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger id="status-filter" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <PanelMessage>Loading users…</PanelMessage>
      ) : users.length === 0 ? (
        <PanelMessage>No users match the current filters.</PanelMessage>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => {
                const isSelf = currentUser?.id === user.id;
                return (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {initials(user.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{user.name}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <RoleBadge role={user.role} />
                        {user.isFeatured ? (
                          <span className="text-xs font-medium text-primary">Featured</span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <UserStatusBadge status={user.status} />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          render={<Link href={`/users/${user.id}`} />}
                        >
                          View
                        </Button>
                        {user.role === "INSTRUCTOR" ? (
                          <Button
                            size="sm"
                            variant={user.isFeatured ? "secondary" : "outline"}
                            disabled={featureId === user.id}
                            onClick={() => {
                              setFeatureId(user.id);
                              setError(null);
                              void updateFeaturedInstructor(user.id, {
                                isFeatured: !user.isFeatured,
                              })
                                .then(() => {
                                  setMessage(
                                    user.isFeatured
                                      ? `${user.name} is no longer featured.`
                                      : `${user.name} is featured.`,
                                  );
                                  setReloadKey((value) => value + 1);
                                })
                                .catch((err: unknown) => {
                                  setError(getErrorMessage(err, "Unable to update featuring"));
                                })
                                .finally(() => setFeatureId(null));
                            }}
                          >
                            {user.isFeatured ? "Unfeature" : "Feature"}
                          </Button>
                        ) : null}
                        {isSelf ? (
                          <span className="self-center text-xs text-muted-foreground">
                            Your account
                          </span>
                        ) : user.status === "SUSPENDED" ? (
                          <Button size="sm" onClick={() => openAction(user, "reactivate")}>
                            Reactivate
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => openAction(user, "suspend")}
                          >
                            Suspend
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Pager
        page={page}
        totalPages={totalPages}
        totalItems={totalItems}
        loading={loading}
        onPage={setPage}
      />

      <UserStatusDialog
        user={target}
        action={action}
        open={target !== null && action !== null}
        onOpenChange={(open) => {
          if (!open) {
            setTarget(null);
            setAction(null);
          }
        }}
        onCompleted={(updated) => {
          setMessage(
            updated.status === "SUSPENDED"
              ? `${updated.name} is suspended.`
              : `${updated.name} is active again.`,
          );
          setReloadKey((value) => value + 1);
        }}
      />
    </div>
  );
}
