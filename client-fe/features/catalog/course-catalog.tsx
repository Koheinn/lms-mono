"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { CourseCard } from "@/features/catalog/course-card";
import { PageShell } from "@/features/shared/page-shell";
import { PaginationBar } from "@/features/shared/pagination-bar";
import { EmptyState, StatusBlock } from "@/features/shared/status-block";
import { listActiveCategories, type CategoryDto } from "@/lib/api/categories";
import { listPublishedCourses, type CourseDifficulty, type CourseDto } from "@/lib/api/courses";
import { getErrorMessage } from "@/lib/api/errors";
import { isAbortError } from "@/lib/catalog/display";

const DIFFICULTIES: Array<{ value: "" | CourseDifficulty; label: string }> = [
  { value: "", label: "All levels" },
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];

const SORTS = [
  { value: "publishedAt:desc", label: "Newest" },
  { value: "publishedAt:asc", label: "Oldest" },
  { value: "title:asc", label: "Title A–Z" },
  { value: "title:desc", label: "Title Z–A" },
] as const;

function readPage(value: string | null): number {
  const page = Number(value);
  if (!Number.isInteger(page) || page < 1) return 1;
  return page;
}

export function CourseCatalog() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const categorySlug = searchParams.get("categorySlug") ?? "";
  const difficulty = searchParams.get("difficulty") ?? "";
  const sortValue = `${searchParams.get("sort") ?? "publishedAt"}:${searchParams.get("order") ?? "desc"}`;
  const page = readPage(searchParams.get("page"));

  const [draftQ, setDraftQ] = useState(q);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [courses, setCourses] = useState<CourseDto[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [missingCategory, setMissingCategory] = useState(false);

  useEffect(() => {
    setDraftQ(q);
  }, [q]);

  const replaceParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (!value) next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router, searchParams],
  );

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      setMissingCategory(false);
      try {
        const activeCategories = await listActiveCategories(signal);
        if (signal.aborted) return;
        setCategories(activeCategories);

        let categoryId: string | undefined;
        if (categorySlug) {
          const match = activeCategories.find((category) => category.slug === categorySlug);
          if (!match) {
            setCourses([]);
            setTotalPages(1);
            setMissingCategory(true);
            setLoading(false);
            return;
          }
          categoryId = match.id;
        }

        const [sort, order] = (SORTS.some((item) => item.value === sortValue)
          ? sortValue
          : "publishedAt:desc"
        ).split(":") as ["publishedAt" | "title" | "createdAt", "asc" | "desc"];

        const difficultyFilter = DIFFICULTIES.some(
          (item) => item.value === difficulty && item.value !== "",
        )
          ? (difficulty as CourseDifficulty)
          : undefined;

        const result = await listPublishedCourses(
          {
            q: q || undefined,
            categoryId,
            difficulty: difficultyFilter,
            page,
            pageSize: 9,
            sort,
            order,
          },
          signal,
        );
        if (signal.aborted) return;
        setCourses(result.data);
        setTotalPages(result.meta?.totalPages ?? 1);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load courses"));
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [categorySlug, difficulty, page, q, sortValue],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const activeCategory = categories.find((category) => category.slug === categorySlug);

  return (
    <PageShell
      title="Explore courses"
      description={
        activeCategory
          ? `Published courses in ${activeCategory.name}.`
          : "Search the published catalog and filter by category or level."
      }
    >
      <form
        className="mb-6 grid gap-3 rounded-2xl border bg-card p-4 shadow-sm md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          replaceParams({ q: draftQ.trim() || null, page: null });
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="catalog-q">Search</Label>
          <Input
            id="catalog-q"
            value={draftQ}
            onChange={(event) => setDraftQ(event.target.value)}
            placeholder="Title or description"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="catalog-category">Category</Label>
          <NativeSelect
            id="catalog-category"
            value={categorySlug}
            onChange={(event) =>
              replaceParams({
                categorySlug: event.target.value || null,
                page: null,
              })
            }
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="catalog-difficulty">Level</Label>
          <NativeSelect
            id="catalog-difficulty"
            value={DIFFICULTIES.some((item) => item.value === difficulty) ? difficulty : ""}
            onChange={(event) =>
              replaceParams({
                difficulty: event.target.value || null,
                page: null,
              })
            }
          >
            {DIFFICULTIES.map((item) => (
              <option key={item.label} value={item.value}>
                {item.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="catalog-sort">Sort</Label>
          <NativeSelect
            id="catalog-sort"
            value={SORTS.some((item) => item.value === sortValue) ? sortValue : "publishedAt:desc"}
            onChange={(event) => {
              const [sort, order] = event.target.value.split(":");
              replaceParams({
                sort: sort === "publishedAt" ? null : sort,
                order: order === "desc" ? null : order,
                page: null,
              });
            }}
          >
            {SORTS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex items-end">
          <Button type="submit" className="w-full md:w-auto">
            Search
          </Button>
        </div>
      </form>

      <StatusBlock
        loading={loading}
        error={error}
        onRetry={() => {
          const controller = new AbortController();
          void load(controller.signal);
        }}
        loadingLabel="Loading courses…"
      >
        {missingCategory ? (
          <EmptyState title="That category is not available">
            <Link href="/courses" className="font-medium text-primary underline-offset-4 hover:underline">
              Clear the category filter
            </Link>
          </EmptyState>
        ) : courses.length === 0 ? (
          <EmptyState title="No published courses matched">
            <Link href="/courses" className="font-medium text-primary underline-offset-4 hover:underline">
              Clear filters
            </Link>
          </EmptyState>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
            <PaginationBar
              page={page}
              totalPages={totalPages}
              onPage={(nextPage) =>
                replaceParams({ page: nextPage <= 1 ? null : String(nextPage) })
              }
            />
          </>
        )}
      </StatusBlock>
    </PageShell>
  );
}
