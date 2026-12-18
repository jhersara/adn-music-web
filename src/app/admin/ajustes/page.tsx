import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsForm, type Settings } from "@/components/admin/site";
import { Card, PageHeader, Skeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Ajustes" };

async function SettingsEditor() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase
    .from("app_settings")
    .select("default_currency,support_email,default_commission_rate,custom_class_commission_rate,payout_threshold,modality_recorded_enabled,modality_private_enabled,modality_group_enabled")
    .eq("key", "main")
    .maybeSingle<Settings>();
  if (!data) return <p className="text-sm text-danger">No se encontraron los ajustes.</p>;
  return (
    <Card className="p-5 md:p-6">
      <SettingsForm settings={data} />
    </Card>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" description="Configuración general de la academia." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <SettingsEditor />
      </Suspense>
    </>
  );
}
