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
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageShell } from "@/features/shared/page-shell";
import { EmptyState, StatusBlock } from "@/features/shared/status-block";
import { listCategories, type CategoryDto } from "@/lib/api/categories";
import { getErrorMessage } from "@/lib/api/errors";
import { isAbortError } from "@/lib/catalog/display";

const icons = [Code2, Palette, Briefcase, FlaskConical, LineChart, Layers] as const;

export function CategoryList() {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await listCategories(
          { q: submitted || undefined, page: 1, pageSize: 100 },
          signal,
        );
        if (signal.aborted) return;
        setCategories(result.data.filter((category) => category.isActive));
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load categories"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [submitted],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <PageShell
      title="Categories"
      description="Active subjects in the catalog. Choose one to see its published courses."
    >
      <form
        className="mb-6 flex max-w-lg flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(query.trim());
        }}
      >
        <label htmlFor="category-q" className="sr-only">
          Search categories
        </label>
        <Input
          id="category-q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search categories"
        />
        <Button type="submit">Search</Button>
      </form>
      <StatusBlock
        loading={loading}
        error={error}
        onRetry={() => {
          const controller = new AbortController();
          void load(controller.signal);
        }}
        loadingLabel="Loading categories…"
      >
        {categories.length === 0 ? (
          <EmptyState title="No active categories matched" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {categories.map((category, index) => {
              const Icon = icons[index % icons.length];
              return (
                <Card key={category.id} className="shadow-sm">
                  <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                    <span className="rounded-xl bg-primary/10 p-2.5 text-primary">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <div>
                      <CardTitle className="text-lg">{category.name}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      {category.description || "Browse published courses in this category."}
                    </p>
                    <Link
                      href={`/courses?categorySlug=${encodeURIComponent(category.slug)}`}
                      className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Browse {category.name} courses
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </StatusBlock>
    </PageShell>
  );
}
