import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Piezas de presentación del panel. Sin estado: sirven en servidor y en cliente. */

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-3 inline-flex text-sm font-semibold text-muted hover:text-paper">
            ← {back.label}
          </Link>
        )}
        <h1 className="text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-ink-soft ${className}`}>{children}</section>;
}

export function CardHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
      <h2 className="text-sm font-bold">{title}</h2>
      {action}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="rounded-2xl border border-line bg-ink-soft p-5">
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>{label}</span>
        {Icon && <Icon size={16} aria-hidden="true" className="text-muted-2" />}
      </div>
      <p className="mt-3 text-[1.75rem] leading-none font-black tracking-[-0.03em] tabular-nums">{value}</p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </div>
  );
}

const TONES = {
  neutral: "border-line-strong text-muted",
  success: "border-success/40 bg-success/10 text-success",
  brand: "border-brand/40 bg-brand-soft text-brand",
  danger: "border-danger/40 bg-danger/10 text-danger",
} as const;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: keyof typeof TONES }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong p-8">
      <p className="text-base font-bold">{title}</p>
      {children && <div className="max-w-lg text-sm text-muted">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Tabla con scroll horizontal propio en pantallas pequeñas. */
export function Table({ head, children, label }: { head: ReactNode; children: ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm" aria-label={label}>
        <thead className="bg-ink-soft text-xs text-muted">
          <tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:font-semibold">{head}</tr>
        </thead>
        <tbody className="[&>tr]:border-t [&>tr]:border-line [&>tr>td]:px-4 [&>tr>td]:py-3 [&>tr>td]:align-middle">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-surface ${className}`} />;
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando">
      <Skeleton className="mb-8 h-12 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="mt-6 h-72" />
    </div>
  );
}

/** Pestañas como enlaces (cada una es una URL; funcionan sin JS). */
export function Tabs({ items, current }: { items: { href: string; label: string; key: string }[]; current: string }) {
  return (
    <nav aria-label="Secciones" className="mb-8 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === current ? "page" : undefined}
          className="-mb-px border-b-2 border-transparent px-4 py-3 text-sm font-semibold whitespace-nowrap text-muted hover:text-paper aria-[current=page]:border-brand aria-[current=page]:text-paper"
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
