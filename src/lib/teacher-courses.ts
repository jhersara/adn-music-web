import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Module, ModuleQuiz } from "@/components/admin/curriculum";
import { type CourseOffer, OFFER_FIELDS } from "@/lib/modalities";

export type OwnCourse = CourseOffer & {
  id: string;
  title: string;
  slug: string | null;
  short_description: string | null;
  description: string;
  price: number;
  currency: string;
  category: string;
  level: string;
  mode: string;
  instrument: string | null;
  duration: string | null;
  image_url: string | null;
  status: string;
  ownership: string;
  created_at: string;
};

/** Datos internos de un curso (comisión y notas de revisión): la base solo los entrega a quien lo gestiona. */
export type CourseReviewInfo = {
  commission_rate: number | null;
  review_notes: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
};

export async function courseReviewInfo(supabase: SupabaseClient, courseId: string): Promise<CourseReviewInfo> {
  const { data } = await supabase.rpc("get_course_review_info", { p_course_id: courseId }).maybeSingle<CourseReviewInfo>();
  return data ?? { commission_rate: null, review_notes: null, submitted_at: null, reviewed_at: null };
}

export const OWN_COURSE_COLUMNS =
  `id,title,slug,short_description,description,price,currency,category,level,mode,instrument,duration,image_url,status,ownership,created_at,${OFFER_FIELDS}` as const;

/** Comisión de la academia y moneda de los cursos de maestros. */
export async function courseTerms(supabase: SupabaseClient) {
  const { data } = await supabase.rpc("get_teacher_course_terms");
  const t = (data ?? {}) as { commissionRate?: number; currency?: string };
  return {
    commission: Number(t.commissionRate ?? 20),
    currency: t.currency ?? "COP",
  };
}

type Raw = Omit<Module, "lessons" | "quiz"> & {
  sort_order: number;
  created_at: string;
  course_lessons: (Module["lessons"][number] & {
    sort_order: number;
    created_at: string;
  })[];
  quizzes: ModuleQuiz | ModuleQuiz[] | null;
};

/** Módulos, lecciones y cuestionario de cada módulo, en orden (la base solo devuelve los de cursos que la persona gestiona). */
export async function loadModules(
  supabase: SupabaseClient,
  courseId: string,
): Promise<Module[]> {
  const { data } = await supabase
    .from("course_modules")
    .select(
      "id,title,description,sort_order,created_at,course_lessons(id,title,description,content_type,content,duration_minutes,is_preview,is_published,sort_order,created_at),quizzes(id,title,instructions,questions,passing_score,max_attempts,status)",
    )
    .eq("course_id", courseId)
    .order("sort_order")
    .order("created_at");
  return ((data ?? []) as unknown as Raw[]).map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    lessons: [...m.course_lessons].sort(
      (a, b) =>
        a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at),
    ),
    quiz: (Array.isArray(m.quizzes) ? m.quizzes[0] : m.quizzes) ?? null,
  }));
}
