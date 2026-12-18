import Link from "next/link";
import { Search, X } from "lucide-react";
import { type CatalogFilters, INSTRUMENTS, LEVELS, MODES } from "@/lib/courses";

type Key = keyof CatalogFilters;

function hrefWith(current: CatalogFilters, key: Key, value: string | undefined) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, [key]: value })) if (v) next.set(k, v);
  const qs = next.toString();
  return qs ? `/cursos?${qs}` : "/cursos";
}

function Group({
  title,
  name,
  options,
  current,
}: {
  title: string;
  name: Key;
  options: readonly { slug: string; label: string }[];
  current: CatalogFilters;
}) {
  const active = current[name];
  return (
    <fieldset>
      <legend className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-muted">{title}</legend>
      <ul className="flex flex-wrap gap-2">
        {[{ slug: "", label: "Todos" }, ...options].map((o) => {
          const on = (active ?? "") === o.slug;
          return (
            <li key={o.slug || "all"}>
              <Link
                href={hrefWith(current, name, o.slug || undefined)}
                scroll={false}
                aria-current={on ? "true" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm transition-colors ${
                  on ? "border-brand bg-brand font-bold text-on-brand" : "border-line-strong hover:border-paper"
                }`}
              >
                {o.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

export function CatalogFiltersBar({ current }: { current: CatalogFilters }) {
  const any = Object.values(current).some(Boolean);
  return (
    <div className="grid gap-8">
      <form action="/cursos" role="search" className="flex max-w-xl items-center gap-2">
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
            placeholder="Busca por curso o instrumento"
            className="h-12 w-full rounded-full border border-line-strong bg-surface pr-4 pl-11 text-[15px] placeholder:text-muted-2 focus:border-paper focus:outline-none"
          />
        </div>
        <button type="submit" className="btn btn-light">
          Buscar
        </button>
      </form>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr_1.4fr]">
        <Group title="Instrumento" name="instrumento" options={INSTRUMENTS} current={current} />
        <Group title="Formato" name="modo" options={MODES} current={current} />
        <Group title="Nivel" name="nivel" options={LEVELS} current={current} />
      </div>
      {any && (
        <Link href="/cursos" scroll={false} className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-brand hover:underline">
          <X size={16} aria-hidden="true" /> Quitar filtros
        </Link>
      )}
    </div>
  );
}
