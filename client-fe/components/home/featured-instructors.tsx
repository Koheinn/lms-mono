"use client";

import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listFeaturedInstructors, type FeaturedInstructor } from "@/lib/api/instructors";
import { isSafeHttpUrl } from "@/lib/catalog/display";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

export function FeaturedInstructors() {
  const [instructors, setInstructors] = useState<FeaturedInstructor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void listFeaturedInstructors(controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setInstructors(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) setInstructors([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-8">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Featured instructors
        </h2>
        <p className="mt-1 text-muted-foreground">
          Instructors highlighted by the NovaLearn team.
        </p>
      </div>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading instructors…</p>
      ) : instructors.length === 0 ? (
        <p className="text-sm text-muted-foreground">No featured instructors yet.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {instructors.map((instructor) => {
            const photo =
              instructor.avatarUrl && isSafeHttpUrl(instructor.avatarUrl)
                ? instructor.avatarUrl
                : null;
            return (
              <Card key={instructor.id} className="shadow-sm">
                <CardHeader className="flex flex-row items-center gap-3 space-y-0">
                  <Avatar className="size-12">
                    {photo ? <AvatarImage src={photo} alt="" /> : null}
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {initials(instructor.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-base">{instructor.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {instructor.headline || "Instructor"}
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {instructor.bio || "This instructor has not added a bio yet."}
                  </p>
                  <p className="text-xs font-medium text-primary">
                    {instructor.courseCount} published {instructor.courseCount === 1 ? "course" : "courses"}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
