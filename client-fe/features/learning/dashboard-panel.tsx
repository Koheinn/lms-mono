"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageShell } from "@/features/shared/page-shell";
import { EmptyState, StatusBlock } from "@/features/shared/status-block";
import { listMyLearning, type LearningSummaryDto } from "@/lib/api/learning";
import { getErrorMessage } from "@/lib/api/errors";
import { clampPercent, formatDate, isAbortError, isSafeHttpUrl } from "@/lib/catalog/display";

export function DashboardPanel() {
  const [items, setItems] = useState<LearningSummaryDto[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const result = await listMyLearning({ page: 1, pageSize: 100 }, signal);
      if (signal.aborted) return;
      setItems(result.data);
      setTotal(result.meta?.totalItems ?? result.data.length);
    } catch (err) {
      if (isAbortError(err)) return;
      setError(getErrorMessage(err, "Unable to load your learning"));
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const inProgress = items.filter((item) => item.status !== "COMPLETED").length;
  const completed = items.filter((item) => item.status === "COMPLETED").length;

  return (
    <PageShell
      title="Dashboard"
      description="Courses you are learning, with progress from your enrollments."
      actions={
        <Button variant="outline" render={<Link href="/courses" />}>
          Explore courses
        </Button>
      }
    >
      <StatusBlock
        loading={loading}
        error={error}
        onRetry={() => {
          const controller = new AbortController();
          void load(controller.signal);
        }}
        loadingLabel="Loading your learning…"
      >
        {items.length === 0 ? (
          <EmptyState title="You have not started a course yet">
            <Link href="/courses" className="font-medium text-primary underline-offset-4 hover:underline">
              Browse the catalog
            </Link>
          </EmptyState>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <SummaryStat label="Enrollments" value={String(total)} />
              <SummaryStat label="In progress" value={String(inProgress)} />
              <SummaryStat label="Completed" value={String(completed)} />
            </div>
            {total > items.length ? (
              <p className="text-sm text-muted-foreground">
                Showing the latest {items.length} of {total}.{" "}
                <Link href="/my-courses" className="font-medium text-primary underline-offset-4 hover:underline">
                  See all enrollments
                </Link>
              </p>
            ) : null}
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((item) => (
                <LearningCard key={item.enrollmentId} item={item} />
              ))}
            </div>
          </div>
        )}
      </StatusBlock>
    </PageShell>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <p className="text-2xl font-semibold text-primary">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

function LearningCard({ item }: { item: LearningSummaryDto }) {
  const percent = clampPercent(item.percentComplete);
  const thumbnail =
    item.course.thumbnailUrl && isSafeHttpUrl(item.course.thumbnailUrl)
      ? item.course.thumbnailUrl
      : null;
  return (
    <Card className="shadow-sm">
      {thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnail} alt="" className="h-32 w-full object-cover" />
      ) : (
        <div className="h-24 bg-gradient-to-br from-primary to-indigo-400" />
      )}
      <CardHeader>
        <CardTitle>{item.course.title}</CardTitle>
        <p className="text-sm text-muted-foreground">Enrolled {formatDate(item.enrolledAt)}</p>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {item.lessonsCompleted}/{item.lessonsTotal} lessons
          </span>
          <span>{percent}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
        <Badge variant={item.status === "COMPLETED" ? "default" : "secondary"}>
          {item.status === "COMPLETED" ? "Completed" : "In progress"}
        </Badge>
      </CardContent>
      <CardFooter>
        <Button className="w-full" render={<Link href={`/learn/${item.course.slug}`} />}>
          {item.status === "COMPLETED" ? "Review course" : "Continue"}
        </Button>
      </CardFooter>
    </Card>
  );
}
