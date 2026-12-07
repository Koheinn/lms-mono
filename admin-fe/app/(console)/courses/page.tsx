import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CoursesBoard } from "@/features/courses/courses-board";
import {
  parseCourseStatusFilter,
  type CourseStatusFilter,
} from "@/lib/api/admin-courses";

export const metadata: Metadata = {
  title: "Courses",
};

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const initialStatus: CourseStatusFilter = parseCourseStatusFilter(params.status);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Courses"
        description="Review submissions, publish pending courses, or archive catalog entries. Rejection reasons stay visible after review."
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Courses" },
        ]}
      />
      <CoursesBoard key={initialStatus} initialStatus={initialStatus} />
    </div>
  );
}
