import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Guitar, Music2, Plus, Search, Star } from "lucide-react";
import { type Instrument, INSTRUMENT_FIELDS, instrumentOf } from "@/lib/instruments";
import { Badge, EmptyState, PageHeader, Skeleton, Table } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { CATEGORY_OPTIONS, labelOf, money, number } from "@/lib/admin/shared";
import { DeleteDemoCourses } from "@/components/admin/course-extras";
import { ALL_ENABLED, type CourseOffer, OFFER_FIELDS, offersOf } from "@/lib/modalities";
import { FlashToast } from "@/components/toast";
import { statusOf } from "@/lib/course-status";

export const metadata: Metadata = { title: "Cursos" };

type Row = CourseOffer & {
  id: string;
  title: string;
  slug: string | null;
  image_url: string | null;
  category: string;
  instrument: string | null;
  mode: string;
  price: number;
  currency: string;
  status: string;
  ownership: string;
  featured: boolean;
  lessons_count: number;
  is_demo: boolean;
  enrollment_open: boolean;
  enrollments: { count: number }[];
};

const FILTERS = [
  { key: "todos", label: "Todos" },
  { key: "publicados", label: "Publicados" },
  { key: "ocultos", label: "Ocultos" },
  { key: "revision", label: "En revisión" },
  { key: "maestros", label: "De maestros" },
];

async function CourseList({ searchParams }: { searchParams: PageProps<"/admin/cursos">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const estado = typeof sp.estado === "string" ? sp.estado : "todos";

  let query = supabase
    .from("courses")
    .select(`id,title,slug,image_url,category,instrument,mode,price,currency,status,ownership,featured,lessons_count,is_demo,enrollment_open,${OFFER_FIELDS},enrollments(count)`)
    .order("sort_order")
    .order("created_at", { ascending: false })
    .limit(200);
  if (estado === "publicados") query = query.eq("status", "active");
  if (estado === "ocultos") query = query.eq("status", "inactive");
  if (estado === "revision") query = query.eq("status", "pending_review");
  if (estado === "maestros") query = query.eq("ownership", "teacher");
  // Los borradores de los maestros no le interesan al admin hasta que los envíen.
  if (estado !== "maestros") query = query.neq("status", "draft");
  if (q) query = query.ilike("title", `%${q.replace(/[%_]/g, "")}%`);

  const [{ data, error }, { count: pending }, { data: instruments }, { count: demos }] = await Promise.all([
    query.returns<Row[]>(),
    supabase.from("courses").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
    supabase.from("instruments").select(INSTRUMENT_FIELDS).returns<Instrument[]>(),
    supabase.from("courses").select("id", { count: "exact", head: true }).eq("is_demo", true),
  ]);
  if (error) {
    return <p role="alert" className="text-sm text-danger">No se pudieron cargar los cursos.</p>;
  }

  return (
    <>
      {sp.borrado === "1" && <FlashToast message="Curso borrado." />}
      {(demos ?? 0) > 0 && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-brand/40 bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            <strong>Hay {demos} cursos demo.</strong> No se muestran en la web pública (solo abren con su enlace directo). Bórralos cuando subas los reales.
          </p>
          <DeleteDemoCourses count={demos ?? 0} />
        </div>
      )}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Filtrar por estado" className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={{ pathname: "/admin/cursos", query: { ...(q ? { q } : {}), estado: f.key } }}
              aria-current={estado === f.key ? "page" : undefined}
              className="shrink-0 rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-muted hover:text-paper aria-[current=page]:border-paper aria-[current=page]:text-paper"
            >
              {f.label}
              {f.key === "revision" && (pending ?? 0) > 0 && (
                <span className="ml-1.5 rounded-full bg-brand px-1.5 text-xs text-on-brand">{pending}</span>
              )}
            </Link>
          ))}
        </nav>
        <form role="search" className="relative sm:w-72">
          <input type="hidden" name="estado" value={estado} />
          <label htmlFor="q-cursos" className="sr-only">
            Buscar curso
          </label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input
            id="q-cursos"
            name="q"
            defaultValue={q}
            placeholder="Buscar por título"
            className="h-10 w-full rounded-full border border-line-strong bg-surface pr-4 pl-10 text-[15px] placeholder:text-muted-2 focus:border-paper focus:outline-none"
          />
        </form>
      </div>

      {data.length === 0 ? (
        q || estado !== "todos" ? (
          <EmptyState title="Ningún curso coincide con la búsqueda.">
            <Link href="/admin/cursos" className="font-semibold text-paper underline">
              Ver todos los cursos
            </Link>
          </EmptyState>
        ) : (
          <EmptyState
            title="Todavía no hay cursos."
            action={
              <Link href="/admin/cursos/nuevo" className="btn btn-primary btn-sm">
                <Plus size={16} aria-hidden="true" /> Crear el primer curso
              </Link>
            }
          >
            Crea un curso, súbele una portada, arma sus módulos y lecciones, y publícalo cuando esté listo. Mientras esté
            oculto nadie lo verá en el catálogo.
          </EmptyState>
        )
      ) : (
        <Table
          label="Cursos"
          head={
            <>
              <th scope="col">Curso</th>
              <th scope="col">Modalidad</th>
              <th scope="col" className="text-right">Precio</th>
              <th scope="col" className="text-right">Lecciones</th>
              <th scope="col" className="text-right">Estudiantes</th>
              <th scope="col">Estado</th>
            </>
          }
        >
          {data.map((c) => (
            <tr key={c.id} className="group relative hover:bg-ink-soft">
              <td>
                <div className="flex items-center gap-3">
                  <div className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-2">
                    {c.image_url ? (
                      <Image src={c.image_url} alt="" fill sizes="48px" className="object-cover" />
                    ) : (
                      <Music2 size={18} aria-hidden="true" className="text-muted-2" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <Link href={`/admin/cursos/${c.id}`} className="font-semibold after:absolute after:inset-0 hover:underline">
                      {c.title}
                    </Link>
                    <p className="flex items-center gap-1.5 text-xs text-muted">
                      {instrumentOf(c, instruments ?? [])?.name ?? labelOf(CATEGORY_OPTIONS, c.category)}
                      {c.featured && (
                        <>
                          <span aria-hidden="true">·</span>
                          <Star size={12} className="fill-brand text-brand" aria-hidden="true" /> Destacado
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </td>
              <td className="text-muted">{offersOf(c, ALL_ENABLED).map((o) => o.label).join(" · ") || "—"}</td>
              <td className="text-right tabular-nums">{Number(c.price) === 0 ? "Gratis" : money(c.price, c.currency)}</td>
              <td className="text-right tabular-nums">{number(c.lessons_count)}</td>
              <td className="text-right tabular-nums">{number(c.enrollments?.[0]?.count ?? 0)}</td>
              <td>
                <span className="flex flex-wrap gap-1.5">
                  <Badge tone={statusOf(c.status).tone}>{statusOf(c.status).label}</Badge>
                  {!c.enrollment_open && <Badge tone="brand">Inscripciones pronto</Badge>}
                  {c.ownership === "teacher" && <Badge>Maestro</Badge>}
                  {c.is_demo && <Badge tone="brand">Demo</Badge>}
                </span>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

export default function CoursesPage(props: PageProps<"/admin/cursos">) {
  return (
    <>
      <PageHeader
        title="Cursos"
        description="Crea, edita y publica los cursos del catálogo. Aquí también revisas los cursos que envían los maestros."
        actions={
          <>
            <Link href="/admin/cursos/instrumentos" className="btn btn-ghost btn-sm">
              <Guitar size={16} aria-hidden="true" /> Instrumentos
            </Link>
            <Link href="/admin/cursos/nuevo" className="btn btn-primary btn-sm">
              <Plus size={16} aria-hidden="true" /> Nuevo curso
            </Link>
          </>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CourseList searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
