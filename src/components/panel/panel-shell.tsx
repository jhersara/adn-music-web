import { Suspense, type ReactNode } from "react";
import { LogOut } from "lucide-react";
import { DashboardShell } from "@/components/admin/shell";
import { Notifications } from "@/components/notifications/bell-server";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/auth/actions";

/** Nombre y «Cerrar sesión» al pie del menú, igual que en el panel de administración. */
async function Account() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: me } = await supabase.from("profiles").select("name").eq("id", userId).maybeSingle<{ name: string }>();
  const name = me?.name ?? "Mi cuenta";
  const initials = name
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
        <p className="truncate text-sm font-semibold">{name}</p>
        <form action={signOut}>
          <button type="submit" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-paper">
            <LogOut size={12} aria-hidden="true" /> Cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );
}

/** Marco del panel del estudiante y del maestro: el mismo del panel de administración, con su propio menú. */
export function PanelShell({ area, children }: { area: "student" | "teacher"; children: ReactNode }) {
  return (
    <DashboardShell
      variant={area}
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
    </DashboardShell>
  );
}
