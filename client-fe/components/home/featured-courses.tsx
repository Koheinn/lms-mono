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

export function FeaturedCourses() {
  return (
    <section className="border-y bg-muted/40">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Featured courses
            </h2>
            <p className="mt-1 text-muted-foreground">
              Mock catalog cards ready to swap for API responses.
            </p>
          </div>
          <Button variant="outline" render={<Link href="/courses" />}>
            Explore all courses
          </Button>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {featuredCourses.map((course) => (
            <Card key={course.id} className="overflow-hidden shadow-sm">
              <div
                className={`flex h-32 items-end bg-gradient-to-br p-4 text-white ${course.accent}`}
              >
                <Badge variant="secondary" className="bg-white/95 text-foreground">
                  {course.category}
                </Badge>
              </div>
              <CardHeader className="space-y-2">
                <CardTitle className="text-base leading-snug">
                  {course.title}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {course.instructor}
                </p>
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
                <span className="font-medium text-foreground">
                  {course.priceLabel}
                </span>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  variant="outline"
                  render={<Link href={`/courses#${course.id}`} />}
                >
                  View course
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
