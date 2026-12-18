import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";

/** Marco de las páginas de cuenta: sin navegación que distraiga, con la marca y un panel de contexto. */
export function AuthShell({ title, intro, children, aside }: { title: string; intro: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-16">
        <Brand />
        <main id="contenido" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <h1 className="display text-[clamp(2.25rem,7vw,3.5rem)]">{title}</h1>
          <div className="mt-4 text-muted">{intro}</div>
          <div className="mt-10">{children}</div>
        </main>
        <p className="text-xs text-muted">
          <Link href="/" className="hover:text-paper">
            ← Volver al inicio
          </Link>
        </p>
      </div>
      <aside className="relative hidden overflow-hidden bg-brand p-16 text-on-brand lg:flex lg:flex-col lg:justify-end">
        {aside ?? (
          <>
            <p className="display text-[clamp(3rem,5.5vw,5.5rem)]">Encuentra tu voz.</p>
            <p className="mt-6 max-w-sm text-on-brand/80">Clases en vivo, 1 a 1 y cursos grabados con maestros que te acompañan paso a paso.</p>
          </>
        )}
      </aside>
    </div>
  );
}
