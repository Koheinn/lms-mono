"use client";

import Link from "next/link";
import {
  Briefcase,
  Code2,
  FlaskConical,
  Layers,
  LineChart,
  Palette,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listCategories, type CategoryDto } from "@/lib/api/categories";
import { getErrorMessage } from "@/lib/api/errors";

const icons = [Code2, Palette, Briefcase, FlaskConical, LineChart, Layers] as const;

export function CategoriesSection() {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void listCategories({ page: 1, pageSize: 6 }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setCategories(result.data.filter((category) => category.isActive));
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(err, "Unable to load categories"));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Browse by category
          </h2>
          <p className="mt-1 text-muted-foreground">
            Active subjects from the course catalog.
          </p>
        </div>
        <Link
          href="/categories"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          View all categories
        </Link>
      </div>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading categories…</p>
      ) : error ? (
        <p className="text-sm text-muted-foreground">{error}</p>
      ) : categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">No active categories yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category, index) => {
            const Icon = icons[index % icons.length];
            return (
              <Link
                key={category.id}
                href={`/courses?categorySlug=${encodeURIComponent(category.slug)}`}
                className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="h-full shadow-sm transition-shadow group-hover:shadow-md">
                  <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                    <span className="rounded-xl bg-primary/10 p-2.5 text-primary">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <CardTitle className="text-base">{category.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {category.description || "Browse published courses in this category."}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
