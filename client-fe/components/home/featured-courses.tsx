"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CourseCard } from "@/features/catalog/course-card";
import { listPublishedCourses, type CourseDto } from "@/lib/api/courses";
import { getErrorMessage } from "@/lib/api/errors";

export function FeaturedCourses() {
  const [courses, setCourses] = useState<CourseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void listPublishedCourses(
      { page: 1, pageSize: 4, sort: "publishedAt", order: "desc" },
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) setCourses(result.data);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(err, "Unable to load courses"));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="border-y bg-muted/40">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Featured courses
            </h2>
            <p className="mt-1 text-muted-foreground">
              Recently published courses from the catalog.
            </p>
          </div>
          <Button variant="outline" render={<Link href="/courses" />}>
            Explore all courses
          </Button>
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading courses…</p>
        ) : error ? (
          <p className="text-sm text-muted-foreground">{error}</p>
        ) : courses.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Published courses will show up here.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
