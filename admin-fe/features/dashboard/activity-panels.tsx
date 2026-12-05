import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CourseStatusBadge } from "@/components/shared/status-badge";
import {
  formatDateTime,
  mockApplications,
  recentActivity,
  recentCourses,
} from "@/lib/mock/admin-data";

export function ActivityPanels() {
  const pending = mockApplications.filter((app) => app.status === "pending");

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="shadow-sm lg:col-span-1">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {recentActivity.map((item, index) => (
            <div key={item.id}>
              <p className="text-sm leading-snug">{item.message}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatDateTime(item.timestamp)}
              </p>
              {index < recentActivity.length - 1 ? (
                <Separator className="mt-4" />
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="shadow-sm lg:col-span-1">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">Recent courses</CardTitle>
          <Button variant="ghost" size="sm" render={<Link href="/courses" />}>
            View all
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {recentCourses.map((course, index) => (
            <div key={course.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{course.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {course.instructor} · {course.enrollments} enrolled
                  </p>
                </div>
                <CourseStatusBadge status={course.status} />
              </div>
              {index < recentCourses.length - 1 ? (
                <Separator className="mt-4" />
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="shadow-sm lg:col-span-1">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">Application queue</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            render={<Link href="/instructor-applications" />}
          >
            Review
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {pending.length} pending · instructor role granted only after approval
          </p>
          {pending.slice(0, 3).map((app, index) => (
            <div key={app.id}>
              <p className="text-sm font-medium">{app.fullName}</p>
              <p className="text-xs text-muted-foreground line-clamp-2">
                {app.qualifications}
              </p>
              {index < Math.min(pending.length, 3) - 1 ? (
                <Separator className="mt-4" />
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
