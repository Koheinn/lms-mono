import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthMessage } from "@/features/auth/components/auth-message";

export const metadata: Metadata = {
  title: "Authentication error",
};

export default function AuthErrorPage() {
  return (
    <AuthCard title="Authentication failed" description="The social sign-in or linking flow could not be completed.">
      <div className="space-y-4">
        <AuthMessage>
          No credentials are shown here. You can try again or continue with email
          and password.
        </AuthMessage>
        <div className="flex flex-wrap gap-2">
          <Button render={<Link href="/login" />}>Back to login</Button>
          <Button variant="outline" render={<Link href="/profile/security" />}>
            Security settings
          </Button>
        </div>
      </div>
    </AuthCard>
  );
}
