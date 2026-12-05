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

const icons = {
  code: Code2,
  palette: Palette,
  briefcase: Briefcase,
  flask: FlaskConical,
  users: Users,
  lineChart: LineChart,
} as const;

export function CategoriesSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Browse by category
          </h2>
          <p className="mt-1 text-muted-foreground">
            Focused catalogs for builders, designers, facilitators, and analysts.
          </p>
        </div>
        <Link
          href="/categories"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          View all categories
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => {
          const Icon = icons[category.icon];
          return (
            <Link
              key={category.id}
              href={`/categories#${category.id}`}
              className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="h-full shadow-sm transition-shadow group-hover:shadow-md">
                <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                  <span className="rounded-xl bg-primary/10 p-2.5 text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <CardTitle className="text-base">{category.name}</CardTitle>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {category.courseCount} courses
                    </p>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {category.description}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
