"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  ExternalLink,
  FolderOpen,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  ListChecks,
  Menu,
  PanelsTopLeft,
  PlugZap,
  Receipt,
  RefreshCw,
  Settings,
  Star,
  TicketPercent,
  TrendingUp,
  UserRound,
  Users,
  Video,
  WalletCards,
  X,
} from "lucide-react";
import { Wordmark } from "@/components/brand";

const ADMIN = [
  {
    title: "General",
    items: [
      { href: "/admin", label: "Resumen", icon: LayoutDashboard, exact: true },
      { href: "/admin/analitica", label: "Analítica", icon: BarChart3 },
    ],
  },
  {
    title: "Academia",
    items: [
      { href: "/admin/cursos", label: "Cursos", icon: BookOpen },
      { href: "/admin/calendario", label: "Calendario", icon: CalendarDays },
      {
        href: "/admin/inscripciones",
        label: "Inscripciones",
        icon: GraduationCap,
      },
      { href: "/admin/certificados", label: "Certificados", icon: Award },
      { href: "/admin/formularios", label: "Formularios", icon: ClipboardList },
      {
        href: "/admin/programas",
        label: "Programas especiales",
        icon: HeartHandshake,
      },
      { href: "/admin/reuniones", label: "Salas de reunión", icon: Video },
      { href: "/admin/asistencia", label: "Asistencia", icon: ClipboardCheck },
    ],
  },
  {
    title: "Personas y dinero",
    items: [
      { href: "/admin/usuarios", label: "Usuarios", icon: Users },
      { href: "/admin/suscripciones", label: "Suscripciones", icon: RefreshCw },
      { href: "/admin/pagos", label: "Pagos", icon: Receipt },
      {
        href: "/admin/finanzas",
        label: "Finanzas docentes",
        icon: WalletCards,
      },
      { href: "/admin/descuentos", label: "Descuentos", icon: TicketPercent },
      { href: "/admin/resenas", label: "Reseñas", icon: Star },
    ],
  },
  {
    title: "Configuración",
    items: [
      { href: "/admin/sitio", label: "Sitio web", icon: PanelsTopLeft },
      { href: "/admin/integraciones", label: "Integraciones", icon: PlugZap },
      { href: "/admin/ajustes", label: "Ajustes", icon: Settings },
    ],
  },
];

const STUDENT = [
  {
    title: "General",
    items: [
      { href: "/panel", label: "Resumen", icon: LayoutDashboard, exact: true },
      { href: "/panel/cursos", label: "Mis cursos", icon: BookOpen },
      { href: "/panel/calendario", label: "Calendario", icon: CalendarDays },
    ],
  },
  {
    title: "Mi aprendizaje",
    items: [
      { href: "/panel/tareas", label: "Tareas", icon: ClipboardCheck },
      { href: "/panel/formularios", label: "Formularios", icon: ClipboardList },
    ],
  },
  {
    title: "Mi cuenta",
    items: [
      { href: "/panel/suscripcion", label: "Mi suscripción", icon: RefreshCw },
      { href: "/panel/pagos", label: "Pagos", icon: Receipt },
      { href: "/panel/perfil", label: "Mi perfil", icon: UserRound },
    ],
  },
];

const TEACHER = [
  {
    title: "General",
    items: [
      { href: "/docente", label: "Resumen", icon: LayoutDashboard, exact: true },
      { href: "/docente/calendario", label: "Calendario", icon: CalendarDays },
    ],
  },
  {
    title: "Enseñanza",
    items: [
      { href: "/docente/clases", label: "Clases", icon: Video },
      { href: "/docente/estudiantes", label: "Estudiantes", icon: Users },
      { href: "/docente/avance", label: "Avance y certificados", icon: ListChecks },
      { href: "/docente/cursos", label: "Mis cursos", icon: BookOpen },
      { href: "/docente/contenido", label: "Contenido", icon: FolderOpen },
      { href: "/docente/tareas", label: "Tareas", icon: ClipboardCheck },
      { href: "/docente/rendimiento", label: "Rendimiento", icon: TrendingUp },
    ],
  },
  {
    title: "Mi cuenta",
    items: [
      { href: "/docente/pagos", label: "Mis pagos", icon: WalletCards },
      { href: "/docente/perfil", label: "Mi perfil", icon: UserRound },
    ],
  },
];

/** Los tres paneles comparten el mismo marco; cambia el menú, el nombre y a dónde lleva el logo. */
const VARIANTS = {
  admin: { groups: ADMIN, home: "/admin", subtitle: "Administración", label: "Panel de administración" },
  student: { groups: STUDENT, home: "/panel", subtitle: "Mi panel", label: "Secciones de mi panel" },
  teacher: { groups: TEACHER, home: "/docente", subtitle: "Panel del maestro", label: "Secciones del panel del maestro" },
} as const;

export type ShellVariant = keyof typeof VARIANTS;
type Group = (typeof VARIANTS)[ShellVariant]["groups"][number];

/** El menú resalta la sección actual; mientras se conoce la ruta, se pinta sin resaltar. */
function NavList({ groups, onNavigate }: { groups: readonly Group[]; onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavItems groups={groups} pathname="" onNavigate={onNavigate} />}>
      <ActiveNav groups={groups} onNavigate={onNavigate} />
    </Suspense>
  );
}

function ActiveNav({ groups, onNavigate }: { groups: readonly Group[]; onNavigate?: () => void }) {
  return <NavItems groups={groups} pathname={usePathname()} onNavigate={onNavigate} />;
}

function NavItems({
  groups,
  pathname,
  onNavigate,
}: {
  groups: readonly Group[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="grid gap-5">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-1.5 px-3 text-[11px] font-bold tracking-[0.08em] text-muted-2 uppercase">
            {group.title}
          </p>
          <ul className="grid gap-0.5">
            {group.items.map((item) => {
              const { href, label, icon: Icon } = item;
              const exact = "exact" in item && item.exact;
              const active = exact
                ? pathname === href
                : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className="group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-muted transition-colors hover:bg-surface hover:text-paper aria-[current=page]:bg-surface-2 aria-[current=page]:text-paper"
                  >
                    <Icon
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 group-aria-[current=page]:text-brand"
                    />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Logo({ home, subtitle }: { home: string; subtitle: string }) {
  return (
    <Link href={home} aria-label={`ADN Music, ${subtitle.toLowerCase()}`} className="flex flex-col items-start gap-1.5">
      <Wordmark className="h-[13px]" />
      <span className="text-[11px] leading-none font-semibold text-muted">{subtitle}</span>
    </Link>
  );
}

export function AdminShell(props: { children: ReactNode; account: ReactNode; bell?: ReactNode }) {
  return <DashboardShell variant="admin" {...props} />;
}

export function DashboardShell({
  variant,
  children,
  account,
  bell,
}: {
  variant: ShellVariant;
  children: ReactNode;
  account: ReactNode;
  bell?: ReactNode;
}) {
  const { groups, home, subtitle, label } = VARIANTS[variant];
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const footer = (
    <div className="grid gap-3 border-t border-line pt-4">
      {account}
      {variant === "student" && (
        <Link href="/cursos" className="flex items-center gap-2 px-3 text-sm font-semibold text-muted hover:text-paper">
          <GraduationCap size={16} aria-hidden="true" /> Explorar cursos
        </Link>
      )}
      <Link
        href="/"
        className="flex items-center gap-2 px-3 text-sm font-semibold text-muted hover:text-paper"
      >
        <ExternalLink size={16} aria-hidden="true" /> Ver el sitio
      </Link>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr] print:block">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-paper focus:px-3 focus:py-2 focus:text-ink"
      >
        Saltar al contenido
      </a>

      {/* Escritorio: barra lateral fija */}
      <aside className="sticky top-0 hidden h-dvh print:hidden flex-col gap-8 overflow-y-auto border-r border-line bg-ink-soft px-4 py-6 lg:flex">
        <div className="px-2">
          <Logo home={home} subtitle={subtitle} />
        </div>
        <nav aria-label={label} className="flex-1">
          <NavList groups={groups} />
        </nav>
        {footer}
      </aside>

      {/* Celular y tableta: barra superior + menú */}
      <div className="sticky top-0 z-30 flex h-16 print:hidden items-center justify-between border-b border-line bg-ink/95 px-4 backdrop-blur lg:hidden">
        <Logo home={home} subtitle={subtitle} />
        <div className="flex items-center gap-3">
          {bell}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-controls="admin-mobile-nav"
            className="grid size-11 place-items-center rounded-full border border-line-strong"
          >
            <Menu size={20} aria-hidden="true" />
            <span className="sr-only">Abrir menú</span>
          </button>
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú del panel"
        >
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-ink/70"
            onClick={() => setOpen(false)}
          />
          <div
            id="admin-mobile-nav"
            className="absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col gap-6 overflow-y-auto border-r border-line bg-ink-soft px-4 py-5 motion-safe:animate-slide-in"
          >
            <div className="flex items-center justify-between px-2">
              <Logo home={home} subtitle={subtitle} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-10 place-items-center rounded-full border border-line-strong"
              >
                <X size={18} aria-hidden="true" />
                <span className="sr-only">Cerrar menú</span>
              </button>
            </div>
            <nav aria-label={label} className="flex-1">
              <NavList groups={groups} onNavigate={() => setOpen(false)} />
            </nav>
            {footer}
          </div>
        </div>
      )}

      <main
        id="admin-main"
        className="min-w-0 print:p-0 px-4 pt-8 pb-20 sm:px-6 lg:px-10 lg:pt-10"
      >
        <div className="mx-auto max-w-[1200px]">
          {bell && (
            <div className="-mt-4 mb-2 hidden justify-end lg:flex print:hidden">
              {bell}
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
