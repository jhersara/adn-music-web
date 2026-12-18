import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { requireUser } from "@/lib/panel";

export const metadata: Metadata = { title: "Formularios", robots: { index: false } };

type Form = { id: string; title: string; description: string | null; allow_multiple_responses: boolean; status: string };

async function Forms() {
  const { supabase } = await requireUser("/panel/formularios");
  const [{ data: forms }, { data: responses }] = await Promise.all([
    supabase.from("forms").select("id,title,description,allow_multiple_responses,status").order("created_at", { ascending: false }).returns<Form[]>(),
    supabase.rpc("get_my_form_responses"),
  ]);
  const answered = new Set(((responses ?? []) as { form_id: string }[]).map((r) => r.form_id));
  const list = (forms ?? []).filter((f) => f.status !== "draft" && f.status !== "archived");

  if (!list.length) {
    return (
      <p className="rounded-2xl border border-dashed border-line-strong p-8 text-muted">
        No tienes formularios pendientes. Cuando tus maestros o la academia te pidan información, aparecerá aquí.
      </p>
    );
  }
  return (
    <ul className="grid max-w-3xl gap-3">
      {list.map((f) => {
        const done = answered.has(f.id);
        const canAnswer = !done || f.allow_multiple_responses;
        return (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-ink-soft p-5">
            <div className="min-w-0">
              <p className="font-bold">{f.title}</p>
              {f.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{f.description}</p>}
              {done && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-success">
                  <CheckCircle2 size={15} aria-hidden="true" /> Ya lo respondiste
                </p>
              )}
            </div>
            {canAnswer && (
              <Link href={`/panel/formularios/${f.id}`} className={`btn btn-sm ${done ? "btn-ghost" : "btn-primary"}`}>
                <ClipboardList size={16} aria-hidden="true" /> {done ? "Responder otra vez" : "Responder"}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function MyFormsPage() {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Formularios</h1>
      <Suspense fallback={<div className="h-40 max-w-3xl animate-pulse rounded-3xl bg-surface" />}>
        <Forms />
      </Suspense>
    </>
  );
}
