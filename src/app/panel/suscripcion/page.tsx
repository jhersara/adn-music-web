import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { SubscriptionCards, type SubscriptionRow } from "@/components/subscription/cards";
import { FlashToast } from "@/components/toast";
import { requireUser } from "@/lib/panel";
import { todayInColombia } from "@/lib/subscriptions";

export const metadata: Metadata = { title: "Mi suscripción", robots: { index: false } };

const FLASH: Record<string, string> = {
  paid: "¡Listo! Recibimos tu pago y ya puedes entrar a tu curso.",
  gratis: "¡Listo! Tu primer mes es gratis y ya puedes entrar a tu curso.",
  waiting: "Tu cupo quedó apartado. Te avisamos cuando el grupo abra.",
  pending: "Estamos confirmando tu pago. Te avisamos en unos minutos.",
};

async function Subscriptions({ searchParams }: { searchParams: PageProps<"/panel/suscripcion">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase, userId } = await requireUser("/panel/suscripcion");
  const { data, error } = await supabase
    .from("subscriptions")
    .select(
      "id,status,modality,amount,first_discount,currency,due_on,next_charge_on,cancel_at_period_end,started_at,created_at,course:courses!fk_subscriptions_course_id(title),method:payment_methods(label)",
    )
    .eq("student_id", userId)
    .order("created_at", { ascending: false })
    .limit(50)
    .returns<SubscriptionRow[]>();
  // Las que terminaron sin llegar a pagarse no aportan nada aquí.
  const list = (data ?? []).filter((s) => s.status !== "cancelled" || s.started_at);
  const today = todayInColombia();
  const flash = typeof sp.listo === "string" ? FLASH[sp.listo] : undefined;

  if (error) return <p role="alert" className="text-sm text-danger">No pudimos cargar tu suscripción. Recarga la página.</p>;
  return (
    <>
      {flash && <FlashToast message={flash} />}
      {!list.length ? (
        <div className="flex max-w-3xl flex-col items-start gap-5 rounded-3xl border border-dashed border-line-strong p-8">
          <p className="max-w-md text-lg">Todavía no tienes una suscripción. Cuando te inscribas a un curso mensual, aquí la manejas.</p>
          <Link href="/cursos" className="btn btn-primary">
            Explorar cursos <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <SubscriptionCards list={list} today={today} />
      )}
      <p className="mt-8 max-w-3xl text-sm text-muted">
        Los recibos de cada mes están en{" "}
        <Link href="/panel/pagos" className="font-bold text-paper hover:text-brand">
          Pagos
        </Link>
        . Lee las reglas en{" "}
        <Link href="/terminos#suscripciones" className="font-bold text-paper hover:text-brand">
          Suscripciones y pagos recurrentes
        </Link>
        .
      </p>
    </>
  );
}

export default function SubscriptionPage({ searchParams }: PageProps<"/panel/suscripcion">) {
  return (
    <>
      <h1 className="mb-10 text-[1.75rem] leading-tight font-black tracking-[-0.03em] md:text-[2rem]">Mi suscripción</h1>
      <Suspense fallback={<div className="h-56 max-w-3xl animate-pulse rounded-3xl bg-surface" />}>
        <Subscriptions searchParams={searchParams} />
      </Suspense>
    </>
  );
}
