import { Brand } from "@/components/layout/brand";
import { AdminNav } from "@/components/layout/admin-nav";

export function AdminSidebar() {
  return (
    <aside className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar lg:flex lg:flex-col">
      <div className="flex h-16 items-center border-b border-sidebar-border px-4">
        <Brand />
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        <AdminNav />
      </div>
      <div className="border-t border-sidebar-border p-4 text-xs text-muted-foreground">
        Role elevation requires admin review. Public signup is student-only.
      </div>
    </aside>
  );
}
