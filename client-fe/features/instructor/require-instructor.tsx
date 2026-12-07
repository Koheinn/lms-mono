"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/features/auth/require-auth";
import { useAuth } from "@/features/auth/auth-provider";

function InstructorRoleGate({ children }: { children: React.ReactNode }) {
  const { status, isAuthenticated, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "loading" || !isAuthenticated || !user) return;
    if (user.role === "INSTRUCTOR") return;
    router.replace(user.role === "STUDENT" ? "/instructor/apply" : "/");
  }, [status, isAuthenticated, user, router]);

  if (status !== "authenticated" || user?.role !== "INSTRUCTOR") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-sm text-muted-foreground">
        Checking instructor access…
      </div>
    );
  }

  return <>{children}</>;
}

export function RequireInstructor({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <InstructorRoleGate>{children}</InstructorRoleGate>
    </RequireAuth>
  );
}
