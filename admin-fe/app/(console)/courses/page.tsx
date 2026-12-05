import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CoursesTable } from "@/features/courses/courses-table";

export const metadata: Metadata = {
  title: "Courses",
};

export default function CoursesPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Courses"
        description="Review catalog entries, publication status, and enrollment volume."
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Courses" },
        ]}
      />
      <CoursesTable />
    </div>
  );
}
