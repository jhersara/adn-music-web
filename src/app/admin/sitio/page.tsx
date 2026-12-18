import type { Metadata } from "next";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { AnnouncementActions, HomepageForm, NewAnnouncement, type Announcement, type Homepage } from "@/components/admin/site";
import { HomeSectionsForm } from "@/components/admin/home-sections-form";
import { Badge, Card, CardHeader, PageHeader, Skeleton } from "@/components/admin/ui";
import { readSections } from "@/lib/home-sections";
import { requireAdmin } from "@/lib/admin/guard";
import { date } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Sitio web" };

function announcementState(a: Announcement) {
  const now = Date.now();
  if (a.status !== "active") return { label: "Pausado", tone: "neutral" as const };
  if (a.ends_at && new Date(a.ends_at).getTime() < now) return { label: "Terminado", tone: "neutral" as const };
  if (a.starts_at && new Date(a.starts_at).getTime() > now) return { label: "Programado", tone: "brand" as const };
  return { label: "Visible", tone: "success" as const };
}

/** Textos, tarjetas y fotos de las secciones nuevas del inicio. */
async function SectionsEditor() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("homepage_configs").select("sections").eq("key", "main").maybeSingle<{ sections: unknown }>();
  return (
    <Card className="mt-8">
      <CardHeader title="Tarjetas y secciones del inicio" />
      <div className="p-5 md:p-6">
        {error ? (
          <p className="text-sm text-muted">
            La edición de estas secciones aún no está activada en la base de datos. Mientras tanto, el inicio usa los textos y fotos por defecto.
          </p>
        ) : (
          <HomeSectionsForm sections={readSections(data?.sections)} />
        )}
      </div>
    </Card>
  );
}

async function SiteEditor() {
  const { supabase } = await requireAdmin();
  const [{ data: home }, { data: announcements }] = await Promise.all([
    supabase
      .from("homepage_configs")
      .select("hero_title,hero_subtitle,hero_cta_label,hero_cta_url,benefits_title,benefits_body,meta_title,meta_description,show_announcement_bar,show_featured_courses,show_benefits,show_how_it_works,show_teachers,show_special_programs,show_final_cta")
      .eq("key", "main")
      .maybeSingle<Homepage>(),
    supabase.from("announcements").select("id,title,body,link_label,link_url,starts_at,ends_at,status").order("created_at", { ascending: false }).returns<Announcement[]>(),
  ]);

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_380px] xl:items-start">
      <Card className="p-5 md:p-6">
        {home ? <HomepageForm home={home} /> : <p className="text-sm text-danger">No se encontró la configuración del inicio.</p>}
      </Card>
      <Card>
        <CardHeader title="Anuncios" />
        <div className="grid gap-4 p-5">
          <p className="text-xs text-muted">Aparecen en una barra arriba del sitio mientras estén activos y dentro de sus fechas.</p>
          <NewAnnouncement />
          {(announcements ?? []).map((a) => {
            const s = announcementState(a);
            return (
              <div key={a.id} className="rounded-xl border border-line p-4">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {a.title} <Badge tone={s.tone}>{s.label}</Badge>
                </p>
                <p className="mt-1 text-sm text-muted">{a.body}</p>
                {(a.starts_at || a.ends_at) && (
                  <p className="mt-1 text-xs text-muted">
                    {a.starts_at ? date(a.starts_at) : "Ya"} → {a.ends_at ? date(a.ends_at) : "sin fecha final"}
                  </p>
                )}
                <div className="mt-3">
                  <AnnouncementActions item={a} />
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

export default function SitePage() {
  return (
    <>
      <PageHeader
        title="Sitio web"
        description="Textos, tarjetas y fotos de la página de inicio, secciones visibles y anuncios."
        actions={
          <a href="/" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
            Ver el inicio <ExternalLink size={14} aria-hidden="true" />
          </a>
        }
      />
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <SiteEditor />
      </Suspense>
      <Suspense fallback={<Skeleton className="mt-8 h-[400px]" />}>
        <SectionsEditor />
      </Suspense>
    </>
  );
}
