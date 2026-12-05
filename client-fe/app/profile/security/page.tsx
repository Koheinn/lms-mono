import type { Metadata } from "next";
import { SecurityPanel } from "@/features/auth/components/security-panel";
import { RequireAuth } from "@/features/auth/require-auth";

export const metadata: Metadata = {
  title: "Security",
};

export default function ProfileSecurityPage() {
  return (
    <RequireAuth>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-6 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Security</h1>
          <p className="text-sm text-muted-foreground">
            Password, linked providers, and active sessions.
          </p>
        </div>
        <SecurityPanel app="client" />
      </div>
    </RequireAuth>
  );
}
