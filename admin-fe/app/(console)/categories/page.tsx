import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CategoriesManager } from "@/features/categories/categories-manager";

export const metadata: Metadata = {
  title: "Categories",
};

export default function CategoriesPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Categories"
        description="Create and edit catalog categories. Removing a category that still has courses deactivates it instead of deleting it."
        crumbs={[
          { label: "Admin", href: "/" },
          { label: "Categories" },
        ]}
      />
      <CategoriesManager />
    </div>
  );
}
