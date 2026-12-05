import {
  BookOpenCheck,
  ClipboardList,
  GraduationCap,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dashboardStats } from "@/lib/mock/admin-data";

const cards = [
  {
    label: "Total students",
    value: dashboardStats.totalStudents,
    icon: Users,
    hint: "Public registrations default to student",
  },
  {
    label: "Instructors",
    value: dashboardStats.totalInstructors,
    icon: GraduationCap,
    hint: "Assigned only after application approval",
  },
  {
    label: "Published courses",
    value: dashboardStats.publishedCourses,
    icon: BookOpenCheck,
    hint: "Visible in the learner catalog",
  },
  {
    label: "Pending applications",
    value: dashboardStats.pendingApplications,
    icon: ClipboardList,
    hint: "Awaiting admin review",
  },
] as const;

export function StatCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label} className="shadow-sm">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {card.label}
              </CardTitle>
              <span className="rounded-lg bg-primary/10 p-2 text-primary">
                <Icon className="size-4" aria-hidden />
              </span>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">
                {card.value.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{card.hint}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
