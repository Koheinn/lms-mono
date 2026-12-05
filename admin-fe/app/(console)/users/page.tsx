import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { UsersTable } from "@/features/users/users-table";

export const metadata: Metadata = {
  title: "Users",
};

export default function UsersPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Users"
        description="Manage student, instructor, and provisioned admin accounts. Roles are never accepted from client input."
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Users" },
        ]}
      />
      <UsersTable />
    </div>
  );
}
