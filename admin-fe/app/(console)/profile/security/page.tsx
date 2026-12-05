import type { Metadata } from "next";
import { SecurityPanel } from "@/features/auth/components/security-panel";

export const metadata: Metadata = {
  title: "Security",
};

export default function AdminSecurityPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Security</h1>
        <p className="text-sm text-muted-foreground">
          Password, linked providers, and sessions.
        </p>
      </div>
      <SecurityPanel app="admin" />
    </div>
  );
}
