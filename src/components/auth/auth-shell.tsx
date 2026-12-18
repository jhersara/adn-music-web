import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { SYMBOL_PATH } from "@/components/brand-paths";

/** Barras de ecualizador: el pulso de la marca. Se quedan quietas si la persona pide menos movimiento. */
function Equalizer({ bars = 5, className = "" }: { bars?: number; className?: string }) {
  const delays = [0, 0.35, 0.15, 0.5, 0.25, 0.6, 0.1];
  return (
    <span aria-hidden="true" className={`inline-flex h-5 items-center gap-[3px] ${className}`}>
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className="block h-full w-[3px] origin-center animate-eq rounded-full bg-current" style={{ animationDelay: `-${delays[i % delays.length]}s` }} />
      ))}
    </span>
  );
}

const POINTS = ["Clases en vivo y 1 a 1", "Maestros que te acompañan", "Certificado al terminar"];

/** Marco de las páginas de cuenta: sin navegación que distraiga, con la marca y un panel de contexto. */
export function AuthShell({ title, intro, children, aside }: { title: string; intro: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="relative isolate flex flex-col overflow-hidden px-5 pt-6 pb-8 sm:px-10 lg:px-16">
        {/* Resplandor naranja: en el celular hace de portada, en escritorio acompaña al panel. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 -right-40 -z-10 size-[28rem] rounded-full bg-brand/25 blur-[110px] lg:-right-64 lg:opacity-60"
        />
        <header className="flex items-center justify-between gap-4">
          <Brand />
          <Link href="/" className="text-sm font-bold text-muted hover:text-paper">
            Inicio
          </Link>
        </header>

        <main id="contenido" className="mx-auto flex w-full max-w-[29rem] flex-1 flex-col justify-center py-10 lg:py-14">
          <p className="flex items-center gap-3 text-xs font-extrabold tracking-[0.14em] text-brand uppercase">
            <Equalizer bars={4} className="h-3.5" />
            Academia de música online
          </p>
          <h1 className="display mt-4 text-[clamp(2.6rem,10vw,4rem)]">{title}</h1>
          <div className="mt-4 text-[17px] text-muted">{intro}</div>
          <div className="mt-8 rounded-[28px] border border-line bg-surface/80 p-5 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.9)] backdrop-blur-sm sm:p-7">
            {children}
          </div>
        </main>

        <footer className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-2">
          <span>© ADN Music</span>
          <Link href="/terminos" className="hover:text-paper">
            Términos
          </Link>
          <Link href="/privacidad" className="hover:text-paper">
            Privacidad
          </Link>
        </footer>
      </div>

      <aside className="sticky top-0 hidden h-dvh overflow-hidden bg-brand text-on-brand lg:block">
        {/* El símbolo de la marca, enorme y recortado, como textura. */}
        <svg viewBox="0 0 256 256" aria-hidden="true" className="absolute -top-[12%] -right-[22%] w-[85%] text-on-brand/[0.07]">
          <path fill="currentColor" fillRule="evenodd" d={SYMBOL_PATH} />
        </svg>
        <div className="relative flex h-full flex-col justify-between p-14 xl:p-16">
          <Equalizer bars={7} className="h-10 [&>span]:w-[5px]" />
          {aside ?? (
            <div>
              <p className="display text-[clamp(3rem,4.7vw,5.75rem)]">
                Encuentra
                <br />
                tu voz.
              </p>
              <ul className="mt-10 grid gap-3 text-[17px] font-bold">
                {POINTS.map((p) => (
                  <li key={p} className="flex items-center gap-3">
                    <span className="size-2 rounded-full bg-on-brand" aria-hidden="true" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
