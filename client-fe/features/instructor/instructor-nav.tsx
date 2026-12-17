"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function InstructorNav({ courseId }: { courseId?: string }) {
  const pathname = usePathname();
  const links = [
    { href: "/instructor", label: "Dashboard", exact: true },
    { href: "/instructor/courses", label: "Courses", exact: false },
  ];
  if (courseId) {
    links.push(
      { href: `/instructor/courses/${courseId}`, label: "Details", exact: true },
      { href: `/instructor/courses/${courseId}/curriculum`, label: "Curriculum", exact: true },
      { href: `/instructor/courses/${courseId}/exams`, label: "Exams", exact: false },
      { href: `/instructor/courses/${courseId}/enrollments`, label: "Enrollments", exact: true },
    );
  }

  return (
    <nav aria-label="Instructor" className="mb-6 flex gap-2 overflow-x-auto">
      {links.map((link) => {
        const active = link.exact
          ? pathname === link.href
          : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap",
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
