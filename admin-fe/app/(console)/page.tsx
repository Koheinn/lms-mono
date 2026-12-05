import { PageHeader } from "@/components/layout/page-header";
import { ActivityPanels } from "@/features/dashboard/activity-panels";
import { EnrollmentChart } from "@/features/dashboard/enrollment-chart";
import { StatCards } from "@/features/dashboard/stat-cards";

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Dashboard"
        description="Monitor learners, instructors, catalog health, and instructor applications awaiting review."
        crumbs={[{ label: "Admin" }, { label: "Dashboard" }]}
      />
      <StatCards />
      <EnrollmentChart />
      <ActivityPanels />
    </div>
  );
}
