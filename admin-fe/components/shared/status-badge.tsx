import { Badge } from "@/components/ui/badge";
import type {
  CourseStatus,
  UserRole,
  UserStatus,
} from "@/lib/mock/admin-data";
import type { ApplicationStatus as ApiApplicationStatus } from "@/lib/api/instructor-applications";

type LegacyApplicationStatus = "pending" | "approved" | "rejected";
type ApplicationStatus = ApiApplicationStatus | LegacyApplicationStatus;

const roleStyles: Record<UserRole, string> = {
  admin: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  instructor: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  student: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};

const userStatusStyles: Record<UserStatus, string> = {
  active: "bg-emerald-100 text-emerald-800",
  disabled: "bg-zinc-100 text-zinc-700",
  pending: "bg-amber-100 text-amber-900",
};

const courseStatusStyles: Record<CourseStatus, string> = {
  published: "bg-emerald-100 text-emerald-800",
  draft: "bg-amber-100 text-amber-900",
  archived: "bg-zinc-100 text-zinc-700",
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
      {role}
    </Badge>
  );
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return (
    <Badge variant="secondary" className={userStatusStyles[status]}>
      {status}
    </Badge>
  );
}

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return (
    <Badge variant="secondary" className={courseStatusStyles[status]}>
      {status}
    </Badge>
  );
}

export function ApplicationStatusBadge({
  status,
}: {
  status: ApplicationStatus;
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
