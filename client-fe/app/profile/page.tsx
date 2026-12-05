import type { Metadata } from "next";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ProfilePanel } from "@/features/auth/components/profile-panel";
import { RequireAuth } from "@/features/auth/require-auth";

export const metadata: Metadata = {
  title: "Profile",
};

export default function ProfilePage() {
  return (
    <RequireAuth>
      <AuthCard title="Your profile" description="Account details managed through NestJS.">
        <ProfilePanel />
      </AuthCard>
    </RequireAuth>
  );
}
