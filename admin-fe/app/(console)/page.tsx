import { PageHeader } from "@/components/layout/page-header";
import { DashboardHome } from "@/features/dashboard/dashboard-home";

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Dashboard"
        description="Live counts for accounts, catalog review, and enrollments."
        crumbs={[{ label: "Admin" }, { label: "Dashboard" }]}
      />
      <DashboardHome />
    </div>
  );
}
