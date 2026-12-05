"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { status, user, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "loading") return;
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }
    if (user && user.role !== "ADMIN") {
      router.replace("/unauthorized");
    }
  }, [status, isAuthenticated, user, router]);

  if (status === "loading") {
    return (
      <div className="px-4 py-16 text-sm text-muted-foreground">
        Checking admin session…
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== "ADMIN") {
    return (
      <div className="px-4 py-16 text-sm text-muted-foreground">
        Redirecting…
      </div>
    );
  }

  return <>{children}</>;
}
