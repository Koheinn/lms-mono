import { cn } from "@/lib/utils";

export function AuthMessage({
  tone = "error",
  children,
}: {
  tone?: "error" | "success" | "info";
  children: React.ReactNode;
}) {
  if (!children) return null;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-3 py-2 text-sm",
        tone === "error" &&
          "border-destructive/30 bg-destructive/5 text-destructive",
        tone === "success" &&
          "border-emerald-500/30 bg-emerald-500/5 text-emerald-800",
        tone === "info" && "border-border bg-muted/40 text-muted-foreground",
      )}
    >
      {children}
    </div>
  );
}
