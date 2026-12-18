import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { EyeOff, Music2 } from "lucide-react";
import { NewInstrumentForm } from "@/components/admin/instruments";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Skeleton, Table } from "@/components/admin/ui";
import { FlashToast } from "@/components/toast";
import { requireAdmin } from "@/lib/admin/guard";
import { number } from "@/lib/admin/shared";
import { type Instrument, INSTRUMENT_FIELDS, instrumentOf, instrumentPhoto } from "@/lib/instruments";

export const metadata: Metadata = { title: "Instrumentos" };

async function InstrumentList({ searchParams }: { searchParams: PageProps<"/admin/cursos/instrumentos">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const [{ data, error }, { data: courses }] = await Promise.all([
    supabase.from("instruments").select(INSTRUMENT_FIELDS).order("sort_order").order("name").returns<Instrument[]>(),
    supabase.from("courses").select("instrument,category").neq("status", "draft").returns<{ instrument: string | null; category: string }[]>(),
  ]);
  if (error) return <p role="alert" className="text-sm text-danger">No se pudieron cargar los instrumentos.</p>;

  const count = new Map<string, number>();
  for (const c of courses ?? []) {
    const slug = instrumentOf(c, data)?.slug;
    if (slug) count.set(slug, (count.get(slug) ?? 0) + 1);
  }

  return (
    <>
      {sp.borrado === "1" && <FlashToast message="Instrumento borrado." />}
      {data.length === 0 ? (
        <EmptyState title="Todavía no hay instrumentos.">Agrega el primero con el formulario de arriba.</EmptyState>
      ) : (
        <Table
          label="Instrumentos"
          head={
            <>
              <th scope="col">Instrumento</th>
              <th scope="col" className="text-right">Orden</th>
              <th scope="col" className="text-right">Cursos</th>
              <th scope="col">Estado</th>
            </>
          }
        >
          {data.map((i) => {
            const photo = instrumentPhoto(i);
            return (
              <tr key={i.id} className="group relative hover:bg-ink-soft">
                <td>
                  <div className="flex items-center gap-3">
                    <div className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 ring-1 ring-line-strong">
                      {photo ? <Image src={photo} alt="" fill sizes="48px" className="object-cover" /> : <Music2 size={18} aria-hidden="true" className="text-muted-2" />}
                    </div>
                    <div className="min-w-0">
                      <Link href={`/admin/cursos/instrumentos/${i.id}`} className="font-semibold after:absolute after:inset-0 hover:underline">
                        {i.name}
                      </Link>
                      <p className="text-xs text-muted">/cursos?instrumento={i.slug}</p>
                    </div>
                  </div>
                </td>
                <td className="text-right tabular-nums">{i.sort_order}</td>
                <td className="text-right tabular-nums">{number(count.get(i.slug) ?? 0)}</td>
                <td>
                  {i.visible ? (
                    <Badge tone="success">Visible</Badge>
                  ) : (
                    <Badge>
                      <EyeOff size={12} aria-hidden="true" /> Oculto
                    </Badge>
                  )}
                  {!photo && <span className="ml-1.5"><Badge tone="brand">Sin foto</Badge></span>}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}

export default function InstrumentsPage(props: PageProps<"/admin/cursos/instrumentos">) {
  return (
    <>
      <PageHeader
        back={{ href: "/admin/cursos", label: "Cursos" }}
        title="Instrumentos"
        description="Son los círculos con foto de la página de cursos. Agrega uno nuevo (violín, bajo, guitarra eléctrica…), súbele su foto y elígelo en el formulario de cada curso."
      />
      <Card className="mb-8">
        <CardHeader title="Agregar instrumento" />
        <div className="p-5">
          <NewInstrumentForm />
        </div>
      </Card>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <InstrumentList searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
