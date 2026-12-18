import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Course } from "@/lib/courses";

/** Lo que cualquiera puede ver de un maestro. La base solo expone estas columnas de maestros activos. */
export type PublicTeacher = {
  id: string;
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
const COURSE_FIELDS =
  "id,title,slug,short_description,description,price,compare_at_price,currency,image_url,duration,category,instrument,level,mode,lessons_count,featured";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  return (data ?? []) as PublicTeacher[];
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
    supabase.from("courses").select(COURSE_FIELDS).eq("teacher_id", id).eq("status", "active").order("sort_order"),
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
  return {
    teacher: teacher.data as PublicTeacher,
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
