import type { Metadata } from "next";
import { Suspense } from "react";
import { CourseCatalog } from "@/features/catalog/course-catalog";

export const metadata: Metadata = {
  title: "Explore courses",
};

export default function CoursesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-muted-foreground sm:px-6">
          Loading courses…
        </div>
      }
    >
      <CourseCatalog />
    </Suspense>
  );
}
