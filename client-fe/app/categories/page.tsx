import type { Metadata } from "next";
import Link from "next/link";
import {
  Briefcase,
  Code2,
  FlaskConical,
  LineChart,
  Palette,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { categories } from "@/lib/mock/client-data";

export const metadata: Metadata = {
  title: "Categories",
};

const icons = {
  code: Code2,
  palette: Palette,
  briefcase: Briefcase,
  flask: FlaskConical,
  users: Users,
  lineChart: LineChart,
} as const;

export default function CategoriesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Categories</h1>
        <p className="text-muted-foreground">
          Explore mock learning areas. Course counts will come from the API later.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {categories.map((category) => {
          const Icon = icons[category.icon];
          return (
            <Card key={category.id} id={category.id} className="shadow-sm">
              <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                <span className="rounded-xl bg-primary/10 p-2.5 text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <CardTitle className="text-lg">{category.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {category.courseCount} courses
                  </p>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {category.description}
                </p>
                <Link
                  href={`/courses?q=${encodeURIComponent(category.name)}`}
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Browse {category.name.toLowerCase()} courses
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
