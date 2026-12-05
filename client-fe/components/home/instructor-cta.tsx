import Link from "next/link";
import { Button } from "@/components/ui/button";

export function InstructorCta() {
  return (
    <section id="teach" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-center lg:p-10">
          <div className="space-y-4">
            <p className="text-sm font-medium tracking-wide text-primary uppercase">
              Teach on NovaLearn
            </p>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Students apply. Admins approve. Then you teach.
            </h2>
            <p className="max-w-2xl text-muted-foreground">
              There is no public instructor signup. Create a student account
              first, submit an instructor application with your qualifications
              and experience, and wait for an administrator to approve or reject
              it. Rejected applicants keep student access.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button render={<Link href="/signup" />}>
                Start as a student
              </Button>
              <Button variant="outline" render={<Link href="/about" />}>
                Read the process
              </Button>
            </div>
          </div>
          <div className="rounded-2xl bg-primary px-5 py-6 text-primary-foreground">
            <ul className="space-y-3 text-sm">
              <li>1. Register as a student</li>
              <li>2. Submit an instructor application</li>
              <li>3. Admin reviews with audit notes</li>
              <li>4. Instructor role assigned only on approval</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
