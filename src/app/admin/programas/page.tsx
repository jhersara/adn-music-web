import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink, Mail, Phone } from "lucide-react";
import { ProgramRequestEditor } from "@/components/admin/academy";
import { Badge, EmptyState, PageHeader, PageSkeleton, Stat } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { PROGRAM_STATUS, date, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Programas especiales" };

type Request = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  church: string | null;
  message: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
  reviewed_at: string | null;
};

const TONE: Record<string, "brand" | "success" | "danger" | "neutral"> = {
  pending: "brand",
  in_review: "neutral",
  contacted: "neutral",
  approved: "success",
  rejected: "danger",
};

async function Requests({ searchParams }: { searchParams: PageProps<"/admin/programas">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const estado = PROGRAM_STATUS.some((s) => s.value === sp.estado) ? String(sp.estado) : "";
  const { data } = await supabase
    .from("special_program_requests")
    .select("id,name,email,phone,church,message,status,admin_notes,created_at,reviewed_at")
    .order("created_at", { ascending: false })
    .limit(500)
    .returns<Request[]>();
  const all = data ?? [];
  const rows = estado ? all.filter((r) => r.status === estado) : all;
  const count = (s: string) => all.filter((r) => r.status === s).length;

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Solicitudes nuevas" value={number(count("pending"))} hint="Sin revisar" />
        <Stat label="En proceso" value={number(count("in_review") + count("contacted"))} hint="Revisión o contactadas" />
        <Stat label="Aprobadas" value={number(count("approved"))} />
        <Stat label="Total" value={number(all.length)} />
      </div>

      <nav aria-label="Filtrar por estado" className="mb-5 flex flex-wrap gap-1">
        {[{ value: "", label: "Todas" }, ...PROGRAM_STATUS].map((s) => (
          <Link
            key={s.value}
            href={s.value ? `/admin/programas?estado=${s.value}` : "/admin/programas"}
            aria-current={s.value === estado ? "page" : undefined}
            className="rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-muted hover:text-paper aria-[current=page]:border-paper aria-[current=page]:text-paper"
          >
            {s.label}
          </Link>
        ))}
      </nav>

      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((r) => (
            <li key={r.id}>
              <details className="group rounded-2xl border border-line bg-ink-soft open:border-line-strong">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-5 [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0">
                    <p className="font-bold">{r.name}</p>
                    <p className="text-sm text-muted">
                      {r.church ?? "Sin iglesia indicada"} · {date(r.created_at, true)}
                    </p>
                  </div>
                  <Badge tone={TONE[r.status] ?? "neutral"}>{PROGRAM_STATUS.find((s) => s.value === r.status)?.label ?? r.status}</Badge>
                </summary>
                <div className="grid gap-5 border-t border-line p-5">
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                    <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-brand">
                      <Mail size={15} aria-hidden="true" /> {r.email}
                    </a>
                    {r.phone && (
                      <>
                        <a href={`tel:${r.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-brand">
                          <Phone size={15} aria-hidden="true" /> {r.phone}
                        </a>
                        <a
                          href={`https://wa.me/${r.phone.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold hover:text-brand"
                        >
                          WhatsApp <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      </>
                    )}
                  </div>
                  {r.message && <p className="max-w-3xl text-sm whitespace-pre-line text-muted">{r.message}</p>}
                  <ProgramRequestEditor id={r.id} status={r.status} notes={r.admin_notes} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={estado ? "No hay solicitudes con ese estado" : "Todavía no hay solicitudes"}>
          Las solicitudes llegan desde la página pública{" "}
          <Link href="/programas/esposas-de-pastores" className="font-semibold text-paper underline">
            Programa para esposas de pastores
          </Link>
          .
        </EmptyState>
      )}
    </>
  );
}

export default function ProgramsPage({ searchParams }: PageProps<"/admin/programas">) {
  return (
    <>
      <PageHeader
        title="Programas especiales"
        description="Solicitudes del programa para esposas de pastores. Revisa cada una, contacta a la persona y registra en qué va."
        actions={
          <Link href="/programas/esposas-de-pastores" target="_blank" className="btn btn-sm btn-ghost">
            Ver página pública <ExternalLink size={14} aria-hidden="true" />
          </Link>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Requests searchParams={searchParams} />
      </Suspense>
    </>
  );
}
