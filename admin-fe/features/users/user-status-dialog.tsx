"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/api/errors";
import {
  reactivateAdminUser,
  suspendAdminUser,
  type AdminUser,
} from "@/lib/api/admin-users";

type StatusAction = "suspend" | "reactivate";

export function UserStatusDialog({
  user,
  action,
  open,
  onOpenChange,
  onCompleted,
}: {
  user: AdminUser | null;
  action: StatusAction | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: (user: AdminUser) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!user || !action) return;
    setPending(true);
    setError(null);
    try {
      const updated =
        action === "suspend"
          ? await suspendAdminUser(user.id)
          : await reactivateAdminUser(user.id);
      onCompleted(updated);
      onOpenChange(false);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update this account"));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {action === "reactivate" ? "Reactivate account" : "Suspend account"}
          </DialogTitle>
          <DialogDescription>
            {user
              ? `${user.name} · ${user.email}`
              : "Confirm this account status change."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            {action === "reactivate"
              ? "They can sign in again. Existing access tokens are revoked."
              : "They are signed out immediately and cannot sign in until an admin reactivates the account."}
          </p>
          {error ? (
            <p className="text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={action === "suspend" ? "destructive" : "default"}
            disabled={pending || !user || !action}
            onClick={() => void confirm()}
          >
            {pending
              ? "Saving…"
              : action === "reactivate"
                ? "Confirm reactivate"
                : "Confirm suspend"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
