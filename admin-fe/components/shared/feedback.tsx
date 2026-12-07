import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function InlineNotice({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "rounded-lg border px-3 py-2 text-sm",
        tone === "error"
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-emerald-500/30 bg-emerald-500/5 text-emerald-800",
      )}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}

export function PanelMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground shadow-sm">
      {children}
    </div>
  );
}

export function Pager({
  page,
  totalPages,
  totalItems,
  loading,
  onPage,
}: {
  page: number;
  totalPages: number;
  totalItems?: number;
  loading?: boolean;
  onPage: (page: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
        {typeof totalItems === "number" ? ` · ${totalItems} total` : ""}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1 || loading}
          onClick={() => onPage(Math.max(1, page - 1))}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages || loading}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
