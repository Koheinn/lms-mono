"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/features/auth/auth-provider";
import type { UserRole } from "@/lib/api/types";
import { cn } from "@/lib/utils";

type NavLink = {
  href: string;
  label: string;
  exact?: boolean;
};

const guestLinks: NavLink[] = [
  { href: "/", label: "Home", exact: true },
  { href: "/courses", label: "Explore Courses" },
  { href: "/categories", label: "Categories" },
  { href: "/about", label: "About" },
];

function linksFor(role: UserRole | null, authenticated: boolean): NavLink[] {
  if (!authenticated || !role) return guestLinks;
  if (role === "INSTRUCTOR") {
    return [
      { href: "/instructor", label: "Instructor", exact: true },
      { href: "/instructor/courses", label: "My courses" },
      { href: "/courses", label: "Explore Courses" },
      { href: "/profile", label: "Profile" },
    ];
  }
  if (role === "STUDENT") {
    return [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/my-courses", label: "My courses" },
      { href: "/courses", label: "Explore Courses" },
      { href: "/instructor/apply", label: "Become instructor" },
    ];
  }
  return [
    { href: "/courses", label: "Explore Courses" },
    { href: "/categories", label: "Categories" },
    { href: "/profile", label: "Profile" },
  ];
}

function isActive(pathname: string, link: NavLink): boolean {
  if (link.exact || link.href === "/") return pathname === link.href;
  return pathname === link.href || pathname.startsWith(`${link.href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { status, user, isAuthenticated, logout } = useAuth();
  const links = linksFor(user?.role ?? null, isAuthenticated);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Brand />

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 md:flex">
          {status === "loading" ? (
            <span className="px-3 text-sm text-muted-foreground">…</span>
          ) : (
            links.map((link) => {
              const active = isActive(pathname, link);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
                  )}
                >
                  {link.label}
                </Link>
              );
            })
          )}
        </nav>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          {status === "loading" ? (
            <span className="text-sm text-muted-foreground">…</span>
          ) : isAuthenticated && user ? (
            <>
              <Button variant="ghost" render={<Link href="/profile" />}>
                {user.name}
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  await logout();
                  window.location.assign("/");
                }}
              >
                Log out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" render={<Link href="/login" />}>
                Login
              </Button>
              <Button render={<Link href="/register" />}>Sign Up</Button>
            </>
          )}
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <Button
                variant="outline"
                size="icon"
                className="ml-auto md:hidden"
                aria-label="Open menu"
              />
            }
          >
            <Menu className="size-4" />
          </SheetTrigger>
          <SheetContent side="right" className="w-80">
            <SheetHeader>
              <SheetTitle className="text-left">
                <Brand />
              </SheetTitle>
            </SheetHeader>
            <nav aria-label="Mobile" className="mt-6 flex flex-col gap-1">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                >
                  {link.label}
                </Link>
              ))}
              {links.some((link) => link.href === "/categories") ? null : (
                <Link
                  href="/categories"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                >
                  Categories
                </Link>
              )}
              {isAuthenticated ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                  >
                    {user?.name ?? "Profile"}
                  </Link>
                  <Link
                    href="/profile/security"
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                  >
                    Security
                  </Link>
                  <button
                    type="button"
                    className="rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-accent"
                    onClick={async () => {
                      setOpen(false);
                      await logout();
                      window.location.assign("/");
                    }}
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
