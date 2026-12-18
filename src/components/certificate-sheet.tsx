import { Wordmark } from "@/components/brand";

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "America/Bogota" }).format(new Date(iso));

/** Hoja del certificado (fondo claro, lista para imprimir o guardar en PDF). La usan el panel del estudiante y el de administración. */
export function CertificateSheet({
  studentName,
  courseTitle,
  duration,
  issuedAt,
  number,
}: {
  studentName: string;
  courseTitle: string;
  duration?: string | null;
  issuedAt: string;
  number: string;
}) {
  return (
    <article className="relative mx-auto aspect-[1.414] w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-paper p-[6%] text-ink print:max-w-none print:rounded-none print:border-0">
      <div className="absolute inset-[3%] rounded-xl border-2 border-ink/15" aria-hidden="true" />
      <div className="relative flex h-full flex-col">
        <div className="flex items-center gap-3">
          <Wordmark className="h-[18px]" />
          <span className="sr-only">ADN Music</span>
        </div>
        <div className="my-auto">
          <p className="text-sm font-bold tracking-[0.2em] uppercase text-ink/60">Certificado de finalización</p>
          <p className="mt-6 text-sm text-ink/60">Otorgado a</p>
          <h2 className="mt-1 text-[clamp(1.75rem,5vw,3.5rem)] leading-none font-black tracking-[-0.04em] uppercase">{studentName}</h2>
          <p className="mt-6 max-w-2xl text-ink/80">
            por completar satisfactoriamente el curso <strong>{courseTitle}</strong>
            {duration ? ` (${duration})` : ""}.
          </p>
        </div>
        <div className="flex items-end justify-between gap-6 text-xs text-ink/60">
          <p>
            Fecha de emisión
            <br />
            <strong className="text-sm text-ink">{longDate(issuedAt)}</strong>
          </p>
          <p className="text-right">
            Número de certificado
            <br />
            <strong className="font-mono text-sm text-ink">{number}</strong>
          </p>
        </div>
      </div>
    </article>
  );
}
