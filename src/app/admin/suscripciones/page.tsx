import type { Metadata } from "next";
import { Suspense } from "react";
import { SubscriptionsBoard, type AdminSubscription, type CourseGroup } from "@/components/admin/subscriptions-board";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Suscripciones" };

async function Subscriptions({ searchParams }: { searchParams: PageProps<"/admin/suscripciones">["searchParams"] }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const [{ data, error }, { data: groups }] = await Promise.all([
    supabase
      .from("subscriptions")
      .select(
        "id,course_id,status,modality,amount,first_discount,currency,due_on,next_charge_on,cancel_at_period_end,failed_attempts,started_at,created_at,student:profiles!fk_subscriptions_student_id(name),course:courses!fk_subscriptions_course_id(title),method:payment_methods(label)",
      )
      .order("created_at", { ascending: false })
      .limit(1000)
      .returns<AdminSubscription[]>(),
    supabase.from("courses").select("id,title,group_min_students,group_started_on").eq("status", "active").eq("offers_group", true).eq("is_demo", false).order("title").returns<CourseGroup[]>(),
  ]);
  if (error) return <p role="alert" className="text-sm text-danger">No se pudieron cargar las suscripciones.</p>;

  return <SubscriptionsBoard data={data ?? []} groups={groups ?? []} estado={typeof sp.estado === "string" ? sp.estado : ""} />;
}

export default function SubscriptionsPage(props: PageProps<"/admin/suscripciones">) {
  return (
    <>
      <PageHeader title="Suscripciones" description="Quién está al día, a quién se le cobra pronto y a quién le falló el pago. Los cobros se hacen solos; aquí solo abres los grupos." />
      <Suspense fallback={<PageSkeleton />}>
        <Subscriptions searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
