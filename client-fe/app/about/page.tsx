import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">About NovaLearn</h1>
        <p className="text-muted-foreground">
          NovaLearn is a professional LMS focused on structured learning experiences,
          clear progress, and trustworthy instructor onboarding.
        </p>
        <div className="space-y-3 rounded-2xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Account rules</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Public registration creates student accounts only.</li>
            <li>
              Students can later apply to become instructors with qualifications,
              experience, and motivation.
            </li>
            <li>
              Administrators review applications and can approve or reject them with
              audit notes.
            </li>
            <li>
              The instructor role is assigned only after approval. Rejection keeps
              student access.
            </li>
            <li>
              Admin accounts are provisioned through a trusted process—never via
              public signup.
            </li>
          </ul>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button render={<Link href="/signup" />}>Create student account</Button>
          <Button variant="outline" render={<Link href="/courses" />}>
            Explore courses
          </Button>
        </div>
      </div>
    </div>
  );
}
