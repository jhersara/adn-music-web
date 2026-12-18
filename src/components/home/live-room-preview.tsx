import { Hand, Mic, MonitorUp, Video } from "lucide-react";

const bars = [0.4, 0.9, 0.6, 1, 0.5, 0.8, 0.35, 0.7, 0.95, 0.55, 0.75, 0.45, 0.85, 0.6, 0.3, 0.65];

function Waveform() {
  return (
    <div aria-hidden="true" className="flex h-10 items-center gap-[3px]">
      {bars.map((h, i) => (
        <span
          key={i}
          className="block w-[3px] origin-center animate-eq rounded-full bg-brand"
          style={{ height: `${h * 100}%`, animationDelay: `${(i % 5) * 0.13}s` }}
        />
      ))}
    </div>
  );
}

function Tile({ label, initial }: { label: string; initial: string }) {
  return (
    <div className="relative grid aspect-[4/3] place-items-center rounded-xl border border-line bg-surface-2">
      <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-sm font-bold text-muted">{initial}</span>
      <span className="absolute bottom-1.5 left-2 text-[11px] text-muted">{label}</span>
    </div>
  );
}

/** Vista ilustrativa del aula en vivo propia de la plataforma. */
export function LiveRoomPreview() {
  return (
    <figure className="relative mx-auto w-full sm:mb-10 max-w-[540px] select-none" aria-label="Vista previa del aula en vivo de ADN Music">
      {/* marcos apilados de la identidad anterior */}
      <div aria-hidden="true" className="absolute inset-3 translate-y-3 rotate-[2deg] sm:inset-0 sm:translate-x-5 sm:translate-y-6 sm:rotate-[5deg] rounded-[28px] border border-brand/35" />
      <div aria-hidden="true" className="absolute inset-3 translate-y-1 -rotate-[1.5deg] sm:inset-0 sm:-translate-x-3 sm:translate-y-3 sm:-rotate-[3deg] rounded-[28px] border border-line" />

      <div className="relative overflow-hidden rounded-[26px] border border-line-strong bg-ink-soft p-3 shadow-[0_30px_80px_-20px_rgb(0_0_0/.8)] sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-[11px] font-bold uppercase tracking-wide">
            <span className="size-2 animate-pulse rounded-full bg-brand" />
            En vivo
          </span>
          <span className="truncate text-[12px] text-muted">Técnica vocal · Grupo jueves</span>
        </div>

        <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-2xl border border-line bg-[linear-gradient(160deg,#1d1d1d,#0e0e0e)]">
          <div className="flex flex-col items-center gap-3">
            <span className="grid size-16 place-items-center rounded-full border border-brand/50 bg-brand-soft text-xl font-black text-brand">M</span>
            <Waveform />
          </div>
          <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1.5 rounded-md bg-ink/70 px-2 py-1 text-[11px]">
            <Mic size={12} className="text-brand" /> Maestra · hablando
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
          <Tile label="Tú" initial="T" />
          <Tile label="Estudiante" initial="E" />
          <Tile label="Estudiante" initial="E" />
        </div>

        <div className="mt-3 flex items-center justify-center gap-2" aria-hidden="true">
          {[Mic, Video, MonitorUp, Hand].map((Icon, i) => (
            <span key={i} className={`grid size-9 place-items-center rounded-full border ${i === 3 ? "border-brand bg-brand text-on-brand" : "border-line text-paper"}`}>
              <Icon size={15} />
            </span>
          ))}
        </div>
      </div>

      <div className="absolute -bottom-12 -right-4 hidden size-28 place-items-center rounded-full border border-brand/60 bg-ink text-center sm:grid lg:-right-12">
        <span className="text-[11px] font-black uppercase leading-tight text-brand">ADN<br />Music</span>
      </div>
      <figcaption className="relative mt-4 inline-block rounded-2xl border border-line bg-surface px-4 py-3 text-[13px] leading-tight sm:absolute sm:-bottom-12 sm:-left-8 sm:mt-0">
        <b className="block">Tu música, tu momento.</b>
        <span className="text-muted">Clases en vivo dentro de la plataforma.</span>
      </figcaption>
    </figure>
  );
}
