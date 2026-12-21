import Link from "next/link";
import type { ReactNode } from "react";

/** Pantalla de aviso de una sala de reunión (cerrada, cancelada, aún no abre…). */
export function MeetingNotice({
  title,
  children,
  back,
  action,
}: {
  title: string;
  children: ReactNode;
  back: { href: string; label: string } | null;
  action?: ReactNode;
}) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-6 px-5 py-12">
      <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
        Sala de reunión · ADN Music
      </p>
      <h1 className="text-[clamp(1.75rem,5vw,2.5rem)] leading-[1.05] font-black tracking-[-0.03em]">
        {title}
      </h1>
      <div className="grid gap-2 text-muted">{children}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        {action}
        <Link href={back?.href ?? "/"} className="btn btn-ghost h-12 w-full">
          {back?.label ?? "Conocer ADN Music"}
        </Link>
      </div>
    </main>
  );
}
