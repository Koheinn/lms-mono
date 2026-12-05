import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { featuredInstructors } from "@/lib/mock/client-data";

export function FeaturedInstructors() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-8">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Featured instructors
        </h2>
        <p className="mt-1 text-muted-foreground">
          Practitioners who joined through the approved instructor application path.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {featuredInstructors.map((instructor) => (
          <Card key={instructor.id} className="shadow-sm">
            <CardHeader className="flex flex-row items-center gap-3 space-y-0">
              <Avatar className="size-12">
                <AvatarFallback className="bg-primary/10 text-primary">
                  {instructor.initials}
                </AvatarFallback>
              </Avatar>
              <div>
                <CardTitle className="text-base">{instructor.name}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {instructor.expertise}
                </p>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{instructor.bio}</p>
              <p className="text-xs font-medium text-primary">
                {instructor.courseCount} courses
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
