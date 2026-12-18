import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { CoverUploader } from "@/components/admin/course-extras";
import { DeleteInstrument, InstrumentForm } from "@/components/admin/instruments";
import { Card, CardHeader, PageHeader, PageSkeleton } from "@/components/admin/ui";
import { FlashToast } from "@/components/toast";
import { requireAdmin } from "@/lib/admin/guard";
import { removeInstrumentPhoto, uploadInstrumentPhoto } from "@/lib/admin/instrument-actions";
import { type Instrument, INSTRUMENT_FIELDS, instrumentPhoto } from "@/lib/instruments";

export const metadata: Metadata = { title: "Editar instrumento" };

async function InstrumentEditor({ params, searchParams }: PageProps<"/admin/cursos/instrumentos/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireAdmin();
  const { data: inst } = await supabase.from("instruments").select(INSTRUMENT_FIELDS).eq("id", id).maybeSingle<Instrument>();
  if (!inst) notFound();

  return (
    <>
      {sp.creado === "1" && <FlashToast message="Instrumento creado. Ahora súbele una foto." />}
      <PageHeader
        back={{ href: "/admin/cursos/instrumentos", label: "Instrumentos" }}
        title={inst.name}
        description={inst.visible ? "Visible en la página de cursos." : "Oculto en la página de cursos."}
        actions={
          <Link href={`/cursos?instrumento=${inst.slug}`} target="_blank" className="btn btn-ghost btn-sm">
            <ExternalLink size={16} aria-hidden="true" /> Ver en la web
          </Link>
        }
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
        <Card>
          <CardHeader title="Datos" />
          <div className="p-5">
            <InstrumentForm instrument={inst} />
          </div>
        </Card>
        <div className="grid gap-6 lg:sticky lg:top-8">
          <Card>
            <CardHeader title="Foto del círculo" />
            <div className="p-5">
              <CoverUploader
                id={inst.id}
                imageUrl={instrumentPhoto(inst)}
                upload={uploadInstrumentPhoto}
                remove={removeInstrumentPhoto}
                noun="foto"
                hint="JPG, PNG o WebP, máximo 4 MB. Se recorta en círculo: usa una foto donde el instrumento quede en el centro."
              />
            </div>
          </Card>
          <Card>
            <CardHeader title="Zona de riesgo" />
            <div className="grid gap-3 p-5 text-sm text-muted">
              <p>Solo se puede borrar un instrumento que no tenga cursos. Si ya tiene, ocúltalo.</p>
              <DeleteInstrument id={inst.id} name={inst.name} />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function InstrumentPage(props: PageProps<"/admin/cursos/instrumentos/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InstrumentEditor {...props} />
    </Suspense>
  );
}
