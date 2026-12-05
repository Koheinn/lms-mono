import Link from "next/link";
import { Brand } from "@/components/layout/brand";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-lg items-center px-4">
          <Link href="/login" className="inline-flex">
            <Brand />
          </Link>
        </div>
      </header>
      {children}
    </div>
  );
}
