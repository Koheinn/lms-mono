import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import { Separator } from "@/components/ui/separator";

const footerGroups = [
  {
    title: "Learn",
    links: [
      { href: "/courses", label: "Explore courses" },
      { href: "/categories", label: "Categories" },
      { href: "/signup", label: "Create student account" },
    ],
  },
  {
    title: "Teach",
    links: [
      { href: "/#teach", label: "Become an instructor" },
      { href: "/about", label: "How approval works" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About NovaLearn" },
      { href: "/login", label: "Student login" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.2fr_repeat(3,1fr)]">
        <div className="space-y-3">
          <Brand />
          <p className="max-w-sm text-sm text-muted-foreground">
            A professional learning platform for structured courses, thoughtful
            instruction, and clear progress.
          </p>
          <p className="text-xs text-muted-foreground">
            Contact placeholder: support@example.com
          </p>
        </div>
        {footerGroups.map((group) => (
          <div key={group.title} className="space-y-3">
            <p className="text-sm font-semibold">{group.title}</p>
            <ul className="space-y-2">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Separator />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>© {new Date().getFullYear()} NovaLearn. All rights reserved.</p>
        <p>Catalog and learning use the NovaLearn API. Payments are not part of this release.</p>
      </div>
    </footer>
  );
}
