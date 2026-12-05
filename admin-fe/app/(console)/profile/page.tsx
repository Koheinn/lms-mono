import type { Metadata } from "next";
import { ProfilePanel } from "@/features/auth/components/profile-panel";

export const metadata: Metadata = {
  title: "Profile",
};

export default function AdminProfilePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          Your administrator account details.
        </p>
      </div>
      <ProfilePanel />
    </div>
  );
}
