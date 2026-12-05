import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ApplicationsBoard } from "@/features/instructor-applications/applications-board";

export const metadata: Metadata = {
  title: "Instructor applications",
};

export default function InstructorApplicationsPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Instructor applications"
        description="Students apply after registering. Only admins can approve or reject. Approval is the only path to the instructor role."
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Instructor applications" },
        ]}
      />
      <ApplicationsBoard />
    </div>
  );
}
