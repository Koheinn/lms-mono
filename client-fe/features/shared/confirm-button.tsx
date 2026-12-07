"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ConfirmButton({
  label,
  confirmText,
  onConfirm,
  pending = false,
  disabled = false,
  variant = "outline",
}: {
  label: string;
  confirmText: string;
  onConfirm: () => void;
  pending?: boolean;
  disabled?: boolean;
  variant?: "outline" | "destructive" | "default" | "secondary";
}) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <Button
        type="button"
        variant={variant}
        disabled={disabled || pending}
        onClick={() => setArmed(true)}
      >
        {label}
      </Button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">{confirmText}</span>
      <Button
        type="button"
        variant={variant === "destructive" ? "destructive" : "default"}
        disabled={pending}
        onClick={onConfirm}
      >
        {pending ? "Working…" : "Confirm"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={pending}
        onClick={() => setArmed(false)}
      >
        Cancel
      </Button>
    </span>
  );
}
