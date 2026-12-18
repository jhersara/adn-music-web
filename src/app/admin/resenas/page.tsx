import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Star } from "lucide-react";
import { ReviewModeration } from "@/components/admin/people";
import { Badge, EmptyState, PageHeader, Skeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { date } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Reseñas" };

type Row = {
  id: string;
  stars: number;
  comment: string | null;
  status: string;
  is_official: boolean;
  official_author_name: string | null;
  created_at: string;
  student: { name: string } | null;
  teacher: { name: string } | null;
  courses: { title: string } | null;
};

const STATUS = [
  { value: "pending", label: "Por revisar", tone: "brand" as const },
  { value: "approved", label: "Publicadas", tone: "success" as const },
  { value: "rejected", label: "Rechazadas", tone: "neutral" as const },
];

async function Reviews({ searchParams }: { searchParams: PageProps<"/admin/resenas">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const estado = STATUS.some((s) => s.value === sp.estado) ? String(sp.estado) : "pending";

  const [{ data, error }, { count: pending }] = await Promise.all([
    supabase
      .from("reviews")
      .select(
        "id,stars,comment,status,is_official,official_author_name,created_at,student:profiles!fk_reviews_student_id(name),teacher:profiles!fk_reviews_teacher_id(name),courses(title)",
      )
      .eq("status", estado)
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<Row[]>(),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  return (
    <>
      <nav aria-label="Filtrar reseñas" className="mb-6 flex flex-wrap gap-1">
        {STATUS.map((s) => (
          <Link
            key={s.value}
            href={`/admin/resenas?estado=${s.value}`}
            aria-current={estado === s.value ? "page" : undefined}
            className="rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-muted hover:text-paper aria-[current=page]:border-paper aria-[current=page]:text-paper"
          >
            {s.label}
            {s.value === "pending" && (pending ?? 0) > 0 && <span className="ml-1.5 rounded-full bg-brand px-1.5 text-xs text-on-brand">{pending}</span>}
          </Link>
        ))}
      </nav>
      {error ? (
        <p role="alert" className="text-sm text-danger">No se pudieron cargar las reseñas.</p>
      ) : !data?.length ? (
        <EmptyState title={estado === "pending" ? "No hay reseñas por revisar." : "No hay reseñas en esta lista."}>
          Las reseñas que dejan los estudiantes al terminar un curso llegan primero aquí. Solo se publican las que apruebes.
        </EmptyState>
      ) : (
        <ul className="grid gap-4">
          {data.map((r) => (
            <li key={r.id} className="grid gap-4 rounded-2xl border border-line bg-ink-soft p-5 lg:grid-cols-[260px_1fr]">
              <div>
                <p className="font-semibold">{r.is_official ? r.official_author_name ?? "Reseña oficial" : r.student?.name ?? "Estudiante"}</p>
                <p className="mt-1 flex items-center gap-0.5" aria-label={`${r.stars} de 5 estrellas`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} size={14} aria-hidden="true" className={n <= r.stars ? "fill-brand text-brand" : "text-muted-2"} />
                  ))}
                </p>
                <p className="mt-2 text-xs text-muted">
                  {r.courses?.title ?? "Clase personalizada"}
                  {r.teacher?.name && ` · ${r.teacher.name}`}
                </p>
                <p className="mt-1 text-xs text-muted">{date(r.created_at)}</p>
                {r.is_official && <div className="mt-2"><Badge>Oficial</Badge></div>}
              </div>
              <ReviewModeration id={r.id} stars={r.stars} comment={r.comment} status={r.status} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function ReviewsPage(props: PageProps<"/admin/resenas">) {
  return (
    <>
      <PageHeader title="Reseñas" description="Revisa lo que escriben los estudiantes antes de que aparezca en el sitio." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Reviews searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
