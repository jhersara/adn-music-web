import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { COURSE_FIELDS, type Course } from "@/lib/courses";
import { teacherSlugs, UUID } from "@/lib/teacher-slug";

/** Lo que cualquiera puede ver de un maestro. La base solo expone estas columnas de maestros activos. */
export type PublicTeacher = {
  id: string;
  /** Parte final de su dirección pública: /maestros/<slug>. */
  slug: string;
  name: string;
  specialty: string | null;
  bio: string | null;
  avatar_url: string | null;
  official_badge: boolean;
  official_badge_label: string | null;
  rating_average: number | null;
  rating_count: number | null;
};

export type PublicReview = {
  id: string;
  stars: number;
  comment: string | null;
  is_official: boolean;
  official_author_name: string | null;
  created_at: string;
};

const TEACHER_FIELDS = "id,name,specialty,bio,avatar_url,official_badge,official_badge_label,rating_average,rating_count";

/** Maestros activos, para la portada y /maestros. Se invalida con la etiqueta "teachers". */
export async function getPublicTeachers(): Promise<PublicTeacher[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("teachers");
  const { data, error } = await createPublicClient()
    .from("profiles")
    .select(TEACHER_FIELDS)
    .eq("role", "teacher")
    .eq("is_active", true)
    .order("official_badge", { ascending: false })
    .order("rating_count", { ascending: false, nullsFirst: false })
    .order("name");
  if (error) throw new Error(`No se pudieron cargar los maestros: ${error.message}`);
  const rows = (data ?? []) as Omit<PublicTeacher, "slug">[];
  const slugs = teacherSlugs(rows);
  return rows.map((t) => ({ ...t, slug: slugs.get(t.id) ?? t.id }));
}

/** Busca un maestro activo por su dirección (o por su id, en enlaces viejos). null si no existe. */
export async function findPublicTeacher(slugOrId: string): Promise<PublicTeacher | null> {
  let key: string;
  try {
    key = decodeURIComponent(slugOrId).toLowerCase();
  } catch {
    return null;
  }
  const teachers = await getPublicTeachers();
  return teachers.find((t) => (UUID.test(key) ? t.id === key : t.slug === key)) ?? null;
}

/** Perfil, cursos activos y reseñas aprobadas de un maestro. null si no existe o no está activo. */
export async function getPublicTeacher(id: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("teachers", "courses", `teacher:${id}`);
  if (!UUID.test(id)) return null;
  const supabase = createPublicClient();
  const [teacher, courses, reviews] = await Promise.all([
    supabase.from("profiles").select(TEACHER_FIELDS).eq("id", id).eq("role", "teacher").eq("is_active", true).maybeSingle(),
    supabase.from("courses").select(COURSE_FIELDS).eq("teacher_id", id).eq("status", "active").eq("is_demo", false).order("sort_order"),
    supabase
      .from("reviews")
      .select("id,stars,comment,is_official,official_author_name,created_at")
      .eq("teacher_id", id)
      .eq("status", "approved")
      .order("is_official", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
  ]);
  if (teacher.error) throw new Error(`No se pudo cargar el maestro: ${teacher.error.message}`);
  if (!teacher.data) return null;
  const slug = (await getPublicTeachers()).find((t) => t.id === id)?.slug ?? id;
  return {
    teacher: { ...teacher.data, slug } as PublicTeacher,
    courses: (courses.data ?? []) as Course[],
    reviews: (reviews.data ?? []) as PublicReview[],
  };
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
