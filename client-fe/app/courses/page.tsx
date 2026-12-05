import type { Metadata } from "next";
import Link from "next/link";
import { Clock3, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { featuredCourses } from "@/lib/mock/client-data";

export const metadata: Metadata = {
  title: "Explore courses",
};

type CoursesPageProps = {
  searchParams?: Promise<{ q?: string }>;
};

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
  const params = searchParams ? await searchParams : {};
  const query = params.q?.trim().toLowerCase() ?? "";
  const courses = query
    ? featuredCourses.filter(
        (course) =>
          course.title.toLowerCase().includes(query) ||
          course.category.toLowerCase().includes(query) ||
          course.instructor.toLowerCase().includes(query),
      )
    : featuredCourses;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Explore courses</h1>
        <p className="text-muted-foreground">
          {query
            ? `Showing mock results for “${params.q}”.`
            : "Browse the mock catalog. Enrollment and payments are not connected yet."}
        </p>
      </div>

      {courses.length === 0 ? (
        <div className="rounded-2xl border bg-card p-10 text-center shadow-sm">
          <p className="text-sm text-muted-foreground">
            No courses matched that search. Try another topic or
            {" "}
            <Link href="/courses" className="font-medium text-primary underline-offset-4 hover:underline">
              clear filters
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <Card key={course.id} id={course.id} className="overflow-hidden shadow-sm">
              <div
                className={`flex h-32 items-end bg-gradient-to-br p-4 text-white ${course.accent}`}
              >
                <Badge variant="secondary" className="bg-white/95 text-foreground">
                  {course.category}
                </Badge>
              </div>
              <CardHeader>
                <CardTitle className="text-base">{course.title}</CardTitle>
                <p className="text-sm text-muted-foreground">{course.instructor}</p>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span>{course.difficulty}</span>
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="size-3.5" aria-hidden />
                  {course.durationHours}h
                </span>
                <span className="inline-flex items-center gap-1">
                  <Star className="size-3.5" aria-hidden />
                  {course.rating.toFixed(1)}
                </span>
                <span className="font-medium text-foreground">{course.priceLabel}</span>
              </CardContent>
              <CardFooter>
                <Button className="w-full" variant="outline" render={<Link href="/signup" />}>
                  Enroll requires student account
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
