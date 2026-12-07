import { Badge } from "@/components/ui/badge";
import type { CourseStatus } from "@/lib/api/admin-courses";
import type { ApplicationStatus } from "@/lib/api/instructor-applications";
import type { UserAccountStatus, UserRole } from "@/lib/api/types";
import { formatEnumLabel } from "@/lib/format";

const roleStyles: Record<UserRole, string> = {
  ADMIN: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  INSTRUCTOR: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  STUDENT: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};

const userStatusStyles: Record<UserAccountStatus, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800",
  SUSPENDED: "bg-zinc-200 text-zinc-800",
};

const courseStatusStyles: Record<CourseStatus, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-800",
  DRAFT: "bg-zinc-100 text-zinc-700",
  PENDING_REVIEW: "bg-amber-100 text-amber-900",
  REJECTED: "bg-rose-100 text-rose-800",
  ARCHIVED: "bg-zinc-200 text-zinc-700",
};

const applicationStatusStyles: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900",
  PENDING: "bg-amber-100 text-amber-900",
  approved: "bg-emerald-100 text-emerald-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
  REJECTED: "bg-rose-100 text-rose-800",
};

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <Badge variant="secondary" className={roleStyles[role]}>
      {formatEnumLabel(role)}
    </Badge>
  );
}

export function UserStatusBadge({ status }: { status: UserAccountStatus }) {
  return (
    <Badge variant="secondary" className={userStatusStyles[status]}>
      {formatEnumLabel(status)}
    </Badge>
  );
}

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return (
    <Badge variant="secondary" className={courseStatusStyles[status]}>
      {formatEnumLabel(status)}
    </Badge>
  );
}

export function ApplicationStatusBadge({
  status,
}: {
  status: ApplicationStatus | "pending" | "approved" | "rejected";
}) {
  return (
    <Badge
      variant="secondary"
      className={applicationStatusStyles[status] ?? "bg-zinc-100 text-zinc-700"}
    >
      {status.toLowerCase()}
    </Badge>
  );
}
