/**
 * Gráficas del panel, sin librerías: barras con CSS y una tabla oculta para lectores de pantalla.
 * Un solo color (el naranja de la marca) para la serie; el resto en neutros.
 */

type Point = { label: string; value: number; title?: string };

export function BarChart({
  data,
  format = (n) => String(n),
  label,
  height = 180,
}: {
  data: Point[];
  format?: (n: number) => string;
  label: string;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const empty = data.every((d) => d.value === 0);
  return (
    <figure className="m-0">
      <div className="relative" style={{ height }} aria-hidden="true">
        {/* Líneas guía */}
        <div className="absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="border-t border-line/60" />
          ))}
        </div>
        <div className="relative flex h-full items-end gap-2 sm:gap-3">
          {data.map((d) => (
            <div key={d.label} className="group relative flex h-full flex-1 items-end justify-center">
              <div
                className={`w-full max-w-12 rounded-t-md transition-colors ${d.value > 0 ? "bg-brand group-hover:bg-brand-hover" : "bg-surface-3"}`}
                style={{ height: d.value > 0 ? `${Math.max(3, (d.value / max) * 100)}%` : 2 }}
              />
              <span className="pointer-events-none absolute -top-7 rounded-md bg-paper px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-ink opacity-0 transition-opacity group-hover:opacity-100">
                {format(d.value)}
              </span>
            </div>
          ))}
        </div>
        {empty && (
          <p className="absolute inset-0 grid place-items-center text-sm text-muted">Aún no hay datos en este periodo.</p>
        )}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3" aria-hidden="true">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center text-xs text-muted capitalize">
            {d.label}
          </span>
        ))}
      </div>
      <figcaption className="sr-only">
        <table>
          <caption>{label}</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <th scope="row">{d.title ?? d.label}</th>
                <td>{format(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}

/** Barras horizontales para rankings (categorías, páginas más vistas). */
export function RankList({ data, format = (n) => String(n), empty }: { data: Point[]; format?: (n: number) => string; empty: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="grid gap-3">
      {data.map((d) => (
        <li key={d.label} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{d.label}</span>
            <span className="font-semibold tabular-nums">{format(d.value)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-3" aria-hidden="true">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
