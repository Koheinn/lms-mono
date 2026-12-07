import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { UsersTable } from "@/features/users/users-table";
import type { UserRole } from "@/lib/api/types";

export const metadata: Metadata = {
  title: "Users",
};

const ROLES = ["ADMIN", "INSTRUCTOR", "STUDENT"] as const;

function parseRole(value: string | undefined): UserRole | "ALL" {
  if (value && (ROLES as readonly string[]).includes(value)) {
    return value as UserRole;
  }
  return "ALL";
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const params = await searchParams;
  const initialRole = parseRole(params.role);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Users"
        description="Search accounts, then suspend or reactivate them. Your own account cannot be suspended."
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Users" },
        ]}
      />
      <UsersTable key={initialRole} initialRole={initialRole} />
    </div>
  );
}
