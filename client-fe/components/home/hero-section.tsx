import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,oklch(0.92_0.05_270),transparent_55%)]" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-20">
        <div className="space-y-6">
          <p className="text-sm font-medium tracking-wide text-primary uppercase">
            Modern learning platform
          </p>
          <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Build real skills with structured courses and trusted instructors.
          </h1>
          <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
            NovaLearn helps students learn with clarity and helps experienced
            practitioners teach after an admin-reviewed instructor application.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" render={<Link href="/courses" />}>
              Explore Courses
            </Button>
            <Button size="lg" variant="outline" render={<Link href="/signup" />}>
              Create Student Account
            </Button>
          </div>
          <form
            action="/courses"
            className="flex max-w-lg flex-col gap-2 sm:flex-row"
            role="search"
          >
            <label htmlFor="course-search" className="sr-only">
              Search courses
            </label>
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="course-search"
                name="q"
                placeholder="Search courses, topics, or skills"
                className="h-11 pl-9"
              />
            </div>
            <Button type="submit" variant="secondary" className="h-11">
              Search
            </Button>
          </form>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <p className="text-3xl font-semibold text-primary">1.2k+</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Active student learners
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <p className="text-3xl font-semibold text-primary">89</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Published courses
            </p>
          </div>
          <div className="rounded-2xl border bg-primary p-5 text-primary-foreground shadow-sm sm:col-span-2 lg:col-span-1 xl:col-span-2">
            <p className="text-sm font-medium opacity-90">Instructor path</p>
            <p className="mt-2 text-lg font-semibold">
              Register as a student, apply to teach, get admin approval.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
