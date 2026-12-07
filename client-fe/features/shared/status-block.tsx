import { Button } from "@/components/ui/button";
import { AuthMessage } from "@/features/auth/components/auth-message";

export function StatusBlock({
  loading,
  error,
  onRetry,
  loadingLabel = "Loading…",
  children,
}: {
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  loadingLabel?: string;
  children: React.ReactNode;
}) {
  if (loading) {
    return <p className="text-sm text-muted-foreground">{loadingLabel}</p>;
  }
  if (error) {
    return (
      <div className="space-y-3">
        <AuthMessage>{error}</AuthMessage>
        {onRetry ? (
          <Button type="button" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    );
  }
  return <>{children}</>;
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-card p-10 text-center shadow-sm">
      <p className="font-medium">{title}</p>
      {children ? (
        <div className="mt-2 text-sm text-muted-foreground">{children}</div>
      ) : null}
    </div>
  );
}
