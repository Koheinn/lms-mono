import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

type BrandProps = {
  className?: string;
  compact?: boolean;
};

export function Brand({ className, compact = false }: BrandProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <GraduationCap className="size-5" aria-hidden />
      </span>
      {!compact ? (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">NovaLearn</p>
          <p className="truncate text-xs text-muted-foreground">Admin</p>
        </div>
      ) : null}
    </div>
  );
}
