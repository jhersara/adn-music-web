import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscountRowActions, NewDiscount, type Discount } from "@/components/admin/discounts";
import { Badge, EmptyState, PageHeader, Skeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { date, money, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Descuentos" };

function state(d: Discount) {
  const now = Date.now();
  if (d.status !== "active") return { label: "Pausado", tone: "neutral" as const };
  if (d.valid_until && new Date(d.valid_until).getTime() < now) return { label: "Vencido", tone: "danger" as const };
  if (d.valid_from && new Date(d.valid_from).getTime() > now) return { label: "Programado", tone: "brand" as const };
  if (d.max_uses && d.current_uses >= d.max_uses) return { label: "Agotado", tone: "danger" as const };
  return { label: "Activo", tone: "success" as const };
}

async function Discounts() {
  const { supabase } = await requireAdmin();
  const [{ data, error }, { data: courses }] = await Promise.all([
    supabase.from("discount_codes").select("*").order("created_at", { ascending: false }).returns<Discount[]>(),
    supabase.from("courses").select("id,title").order("title"),
  ]);
  const list = courses ?? [];
  const titles = new Map(list.map((c) => [c.id, c.title]));

  return (
    <div className="grid gap-6">
      <NewDiscount courses={list} />
      {error ? (
        <p role="alert" className="text-sm text-danger">No se pudieron cargar los códigos.</p>
      ) : !data?.length ? (
        <EmptyState title="Aún no hay códigos de descuento.">
          Crea códigos para campañas, becas o aliados. Puedes limitar cuántas veces se usan, hasta qué fecha y en qué cursos.
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {data.map((d) => {
            const s = state(d);
            return (
              <li key={d.id} className="rounded-2xl border border-line bg-ink-soft p-5">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-lg font-bold tracking-wide">{d.code}</span>
                      <Badge tone={s.tone}>{s.label}</Badge>
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {d.type === "percentage" ? `${Number(d.value)}% de descuento` : `${money(d.value, d.currency)} de descuento`}
                      {" · "}
                      {number(d.current_uses)}
                      {d.max_uses ? ` de ${number(d.max_uses)}` : ""} usos
                      {d.valid_until && ` · hasta ${date(d.valid_until)}`}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {d.course_ids?.length ? `Cursos: ${d.course_ids.map((id) => titles.get(id) ?? "—").join(", ")}` : "Sirve para todos los cursos"}
                    </p>
                  </div>
                </div>
                <div className="mt-4 border-t border-line pt-3">
                  <DiscountRowActions discount={d} courses={list} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function DiscountsPage() {
  return (
    <>
      <PageHeader title="Descuentos" description="Códigos que los estudiantes escriben al pagar. En clases 1 a 1 y grupales cubren solo el primer mes, también los del 100 %." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Discounts />
      </Suspense>
    </>
  );
}
