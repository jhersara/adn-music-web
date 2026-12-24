import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ClassroomView,
  type ClassroomSubmission,
  type ClassroomTask,
} from "@/components/student/classroom-view";
import { requireUser } from "@/lib/panel";
import type { Curriculum } from "@/lib/student";

export const metadata: Metadata = { title: "Aula", robots: { index: false } };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : null;

async function Classroom({
  params,
  searchParams,
}: PageProps<"/panel/cursos/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, userId } = await requireUser(`/panel/cursos/${id}`);

  // La base no envía el contenido de lo que este estudiante todavía no puede abrir.
  const [{ data, error }, assignments] = await Promise.all([
    supabase.rpc("get_course_curriculum", { p_course_id: id }),
    supabase
      .from("assignments")
      .select("id,title,due_at,max_score,module_id")
      .eq("course_id", id)
      .eq("status", "published")
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(50)
      .returns<ClassroomTask[]>(),
  ]);
  if (error || !data) notFound();

  const tasks = assignments.data ?? [];
  const { data: subs } = tasks.length
    ? await supabase
        .from("assignment_submissions")
        .select("assignment_id,status,score")
        .eq("student_id", userId)
        .in(
          "assignment_id",
          tasks.map((t) => t.id),
        )
        .returns<ClassroomSubmission[]>()
    : { data: [] as ClassroomSubmission[] };

  return (
    <ClassroomView
      curriculum={data as Curriculum}
      tasks={tasks}
      submissions={subs ?? []}
      lessonId={one(sp.leccion)}
      quizId={one(sp.examen)}
    />
  );
}

export default function ClassroomPage(props: PageProps<"/panel/cursos/[id]">) {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface" />}
    >
      <Classroom {...props} />
    </Suspense>
  );
}
