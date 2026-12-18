import type { Metadata } from "next";
import { Suspense } from "react";
import { FormBuilder } from "@/components/admin/form-builder";
import { PageHeader, PageSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Nuevo formulario" };

async function Builder() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("courses").select("id,title").order("title");
  return <FormBuilder courses={data ?? []} />;
}

export default function NewFormPage() {
  return (
    <>
      <PageHeader title="Nuevo formulario" back={{ href: "/admin/formularios", label: "Formularios" }} />
      <Suspense fallback={<PageSkeleton />}>
        <Builder />
      </Suspense>
    </>
  );
}
