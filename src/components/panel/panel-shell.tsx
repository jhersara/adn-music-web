import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { Brand } from "@/components/brand";
import { SiteFooter } from "@/components/site-footer";
import { PanelNav, type NavItem } from "@/components/panel/panel-nav";
import { Notifications } from "@/components/notifications/bell-server";
import { signOut } from "@/lib/auth/actions";

/** Marco común del panel del estudiante y del maestro: marca, pestañas y cerrar sesión. Sin enlaces a otros paneles. */
export function PanelShell({ items, label, children }: { items: NavItem[]; label: string; children: ReactNode }) {
  return (
    <>
      <header className="border-b border-line print:hidden">
        <div className="container-page flex h-16 items-center justify-between md:h-20">
          <Brand />
          <div className="flex items-center gap-4 sm:gap-5">
            <Suspense fallback={<span className="size-10" aria-hidden="true" />}>
              <Notifications />
            </Suspense>
            <Link href="/cursos" className="hidden text-sm font-bold text-muted hover:text-paper sm:inline">
              Catálogo
            </Link>
            <form action={signOut}>
              <button type="submit" className="inline-flex items-center gap-2 text-sm font-bold text-muted hover:text-paper">
                <LogOut size={16} aria-hidden="true" /> Cerrar sesión
              </button>
            </form>
          </div>
        </div>
        <nav aria-label={label} className="container-page flex gap-6 overflow-x-auto">
          <Suspense fallback={<PanelNav items={items} fallback />}>
            <PanelNav items={items} />
          </Suspense>
        </nav>
      </header>
      <main id="contenido" className="container-page min-h-[60dvh] pt-12 pb-24 md:pt-16">
        {children}
      </main>
      <div className="print:hidden">
        <SiteFooter />
      </div>
    </>
  );
}
