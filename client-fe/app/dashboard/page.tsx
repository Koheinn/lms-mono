import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/require-auth";
import { DashboardPanel } from "@/features/learning/dashboard-panel";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardPanel />
    </RequireAuth>
  );
}
