import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { enrollmentTrend } from "@/lib/mock/admin-data";

export function EnrollmentChart() {
  const max = Math.max(...enrollmentTrend.map((point) => point.enrollments));

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">Enrollment trend</CardTitle>
        <p className="text-sm text-muted-foreground">
          Mock enrollments over the last six months (CSS chart — no chart library).
        </p>
      </CardHeader>
      <CardContent>
        <div
          className="flex h-48 items-end gap-3"
          role="img"
          aria-label="Bar chart of monthly enrollments"
        >
          {enrollmentTrend.map((point) => {
            const height = Math.round((point.enrollments / max) * 100);
            return (
              <div
                key={point.month}
                className="flex flex-1 flex-col items-center gap-2"
              >
                <span className="text-xs font-medium text-muted-foreground">
                  {point.enrollments}
                </span>
                <div className="flex h-36 w-full items-end rounded-md bg-muted/60 p-1">
                  <div
                    className="w-full rounded-md bg-primary transition-[height]"
                    style={{ height: `${height}%` }}
                    title={`${point.month}: ${point.enrollments}`}
                  />
                </div>
                <span className="text-xs text-muted-foreground">{point.month}</span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
