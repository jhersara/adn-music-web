import type { Metadata } from "next";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { AdminShell } from "@/components/admin/shell";
import { Notifications } from "@/components/notifications/bell-server";
import { requireAdmin } from "@/lib/admin/guard";
import { signOut } from "@/lib/auth/actions";

export const metadata: Metadata = {
  title: { default: "Administración", template: "%s · Administración | ADN Music" },
  robots: { index: false, follow: false },
};

async function Account() {
  const { me } = await requireAdmin();
  const initials = me.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div className="flex items-center gap-3 px-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-bold">
        {initials}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{me.name}</p>
        <form action={signOut}>
          <button type="submit" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-paper">
            <LogOut size={12} aria-hidden="true" /> Cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminShell
      bell={
        <Suspense fallback={<span className="size-10" aria-hidden="true" />}>
          <Notifications />
        </Suspense>
      }
      account={
        <Suspense fallback={<div className="mx-3 h-9 animate-pulse rounded-full bg-surface" />}>
          <Account />
        </Suspense>
      }
    >
      {children}
    </AdminShell>
  );
}
