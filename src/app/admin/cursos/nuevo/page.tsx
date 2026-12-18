import type { Metadata } from "next";
import { Suspense } from "react";
import { CourseForm } from "@/components/admin/course-form";
import { PageHeader, Skeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { getEnabledModalities } from "@/lib/courses";

export const metadata: Metadata = { title: "Nuevo curso" };

async function NewCourse() {
  const { supabase } = await requireAdmin();
  const [{ data: teachers }, { data: instruments }, enabled] = await Promise.all([
    supabase.from("profiles").select("id,name").eq("role", "teacher").eq("is_active", true).order("name"),
    supabase.from("instruments").select("slug,name,category,visible").order("sort_order").order("name"),
    getEnabledModalities(),
  ]);
  return <CourseForm teachers={teachers ?? []} instruments={instruments ?? []} enabled={enabled} />;
}

export default function NewCoursePage() {
  return (
    <>
      <PageHeader
        title="Nuevo curso"
        description="Empieza con lo básico. Después de crearlo podrás subir la portada y armar los módulos y lecciones."
        back={{ href: "/admin/cursos", label: "Cursos" }}
      />
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <NewCourse />
      </Suspense>
    </>
  );
}
