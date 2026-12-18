import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormFill, type FillQuestion } from "@/components/panel/form-fill";
import { requireUser } from "@/lib/panel";

export const metadata: Metadata = { title: "Responder formulario", robots: { index: false } };

async function Fill({ params }: { params: PageProps<"/panel/formularios/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, userId } = await requireUser(`/panel/formularios/${id}`);
  const [{ data: form }, { data: questions }] = await Promise.all([
    supabase.from("forms").select("id,title,description,status").eq("id", id).maybeSingle(),
    supabase.from("form_questions").select("id,type,label,required,options,image_url").eq("form_id", id).order("sort_order").returns<FillQuestion[]>(),
  ]);
  if (!form || form.status === "draft" || form.status === "archived") notFound();

  return (
    <div className="max-w-2xl">
      <Link href="/panel/formularios" className="text-sm font-bold text-muted hover:text-paper">← Formularios</Link>
      <h1 className="mt-6 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">{form.title}</h1>
      {form.description && <p className="mt-4 whitespace-pre-line text-muted">{form.description}</p>}
      <div className="mt-10">
        <FormFill formId={form.id} userId={userId} questions={questions ?? []} />
      </div>
    </div>
  );
}

export default function FillFormPage({ params }: PageProps<"/panel/formularios/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 max-w-2xl animate-pulse rounded-3xl bg-surface" />}>
      <Fill params={params} />
    </Suspense>
  );
}
