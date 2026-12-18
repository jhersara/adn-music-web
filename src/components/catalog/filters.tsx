import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown, ListMusic, Music2, Search, SlidersHorizontal, X } from "lucide-react";
import { type CatalogFilters, LEVELS } from "@/lib/courses";
import { type EnabledModalities, MODALITIES } from "@/lib/modalities";
import { type Instrument, instrumentPhoto } from "@/lib/instruments";

type Key = keyof CatalogFilters;

function hrefWith(current: CatalogFilters, key: Key, value: string | undefined) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, [key]: value })) if (v) next.set(k, v);
  const qs = next.toString();
  return qs ? `/cursos?${qs}` : "/cursos";
}

/** Fila que en el celular se desliza de lado en vez de partirse en varias líneas. */
function Rail({ children, className = "", label }: { children: ReactNode; className?: string; label: string }) {
  return (
    <ul aria-label={label} className={`-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden ${className}`}>
      {children}
    </ul>
  );
}

/** Instrumentos como círculos con foto, al estilo de las "historias". */
function InstrumentRail({ current, instruments }: { current: CatalogFilters; instruments: Instrument[] }) {
  const active = current.instrumento ?? "";
  const items = [{ slug: "", label: "Todos", photo: null }, ...instruments.map((i) => ({ slug: i.slug, label: i.name, photo: instrumentPhoto(i) }))];
  return (
    <Rail label="Instrumento" className="gap-4 py-2 md:gap-6">
      {items.map((o) => {
        const on = active === o.slug;
        return (
          <li key={o.slug || "all"} className="shrink-0">
            <Link
              href={hrefWith(current, "instrumento", o.slug || undefined)}
              scroll={false}
              aria-current={on ? "true" : undefined}
              className="group flex w-[4.75rem] flex-col items-center gap-2 md:w-20"
            >
              <span
                className={`relative grid size-[4.5rem] place-items-center overflow-hidden rounded-full ring-offset-4 ring-offset-ink transition md:size-20 ${
                  on ? "ring-2 ring-brand" : "ring-1 ring-line-strong group-hover:ring-paper"
                } ${o.slug ? "bg-surface-2" : on ? "bg-brand text-on-brand" : "bg-surface-2 text-paper"}`}
              >
                {o.photo ? (
                  <Image src={o.photo} alt="" fill sizes="80px" className="object-cover transition-transform duration-500 group-hover:scale-110" />
                ) : o.slug ? (
                  <Music2 size={24} aria-hidden="true" className="text-muted" />
                ) : (
                  <ListMusic size={26} aria-hidden="true" />
                )}
              </span>
              <span className={`text-center text-xs leading-tight ${on ? "font-bold text-paper" : "text-muted group-hover:text-paper"}`}>{o.label}</span>
            </Link>
          </li>
        );
      })}
    </Rail>
  );
}

function ChipGroup({
  title,
  all,
  name,
  options,
  current,
}: {
  title: string;
  all: string;
  name: Key;
  options: readonly { slug: string; label: string }[];
  current: CatalogFilters;
}) {
  const active = current[name] ?? "";
  return (
    <Rail label={title}>
      {[{ slug: "", label: all }, ...options].map((o) => {
        const on = active === o.slug;
        return (
          <li key={o.slug || "all"} className="shrink-0">
            <Link
              href={hrefWith(current, name, o.slug || undefined)}
              scroll={false}
              aria-current={on ? "true" : undefined}
              className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm whitespace-nowrap transition-colors ${
                on ? "border-brand bg-brand font-bold text-on-brand" : "border-line-strong hover:border-paper"
              }`}
            >
              {o.label}
            </Link>
          </li>
        );
      })}
    </Rail>
  );
}

export function CatalogFiltersBar({ current, instruments, enabled }: { current: CatalogFilters; instruments: Instrument[]; enabled: EnabledModalities }) {
  const modes = MODALITIES.filter((m) => enabled[m.key]);
  const any = Object.values(current).some(Boolean);
  const extra = [current.modo, current.nivel].filter(Boolean).length;
  return (
    <div>
      <InstrumentRail current={current} instruments={instruments} />

      <div className="mt-8 flex flex-col gap-3 border-y border-line py-5 md:flex-row md:items-start md:justify-between">
        <form action="/cursos" role="search" className="flex items-center gap-2 md:w-[26rem]">
          {current.instrumento && <input type="hidden" name="instrumento" value={current.instrumento} />}
          {current.modo && <input type="hidden" name="modo" value={current.modo} />}
          {current.nivel && <input type="hidden" name="nivel" value={current.nivel} />}
          <label htmlFor="q" className="sr-only">
            Buscar cursos
          </label>
          <div className="relative flex-1">
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={current.q}
              maxLength={80}
              placeholder="¿Qué quieres aprender?"
              className="h-12 w-full rounded-full border border-line-strong bg-surface pr-4 pl-11 text-[15px] placeholder:text-muted-2 focus:border-paper focus:outline-none"
            />
          </div>
          <button type="submit" className="btn btn-light">
            Buscar
          </button>
        </form>

        <details className="group md:max-w-[34rem]" open={extra > 0}>
          <summary className="inline-flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-full border border-line-strong px-5 text-sm font-bold transition-colors hover:border-paper md:float-right [&::-webkit-details-marker]:hidden">
            <SlidersHorizontal size={16} aria-hidden="true" /> Modalidad y nivel
            {extra > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[11px] text-on-brand">{extra}</span>}
            <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-4 grid gap-3 md:clear-both md:justify-items-end">
            {modes.length > 1 && <ChipGroup title="Modalidad" all="Todas" name="modo" options={modes} current={current} />}
            <ChipGroup title="Nivel" all="Todos los niveles" name="nivel" options={LEVELS} current={current} />
          </div>
        </details>
      </div>

      {any && (
        <Link href="/cursos" scroll={false} className="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-bold text-brand hover:underline">
          <X size={16} aria-hidden="true" /> Quitar filtros
        </Link>
      )}
    </div>
  );
}
