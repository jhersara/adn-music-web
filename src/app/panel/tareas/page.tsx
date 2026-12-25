import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MyTasksView } from "@/components/student/my-tasks";
import {
  taskOrder,
  toMyTask,
  type AssignmentRow,
  type SubmissionRow,
} from "@/lib/my-tasks";
import { requireUser } from "@/lib/panel";
import { getPublicTeachers } from "@/lib/teachers-public";

export const metadata: Metadata = {
  title: "Mis tareas",
  robots: { index: false },
};

type Overview = {
  status: string;
  course: { id: string; teacherId: string | null };
  progressSummary?: { closedModules?: string[] };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nowMs = () => Date.now();

async function Tasks({
  searchParams,
}: {
  searchParams: PageProps<"/panel/tareas">["searchParams"];
}) {
  const { tarea } = await searchParams;
  const wanted = typeof tarea === "string" && UUID.test(tarea) ? tarea : null;
  const { supabase, userId } = await requireUser(
    wanted ? `/panel/tareas?tarea=${wanted}` : "/panel/tareas",
  );
  const now = nowMs();
  // La base solo devuelve tareas publicadas de cursos donde el estudiante está inscrito, y solo sus propias entregas.
  const [assignments, submissions, overview, teachers] = await Promise.all([
    supabase
      .from("assignments")
      .select(
        "id,title,instructions,due_at,max_score,submission_type,course_id,module_id,course:courses!fk_assignments_course_id(title)",
      )
      .eq("status", "published")
      .order("due_at", { ascending: false, nullsFirst: true })
      .limit(200)
      .returns<AssignmentRow[]>(),
    supabase
      .from("assignment_submissions")
      .select(
        "assignment_id,content,file_key,mime_type,status,submitted_at,score,feedback",
      )
      .eq("student_id", userId)
      .order("submitted_at", { ascending: false })
      .limit(500)
      .returns<SubmissionRow[]>(),
    supabase.rpc("get_my_enrollment_overview"),
    getPublicTeachers().catch(() => []),
  ]);

  // Con datos a medias se podría pedir de nuevo algo que ya entregó: mejor decirlo.
  const error = assignments.error ?? submissions.error ?? overview.error;
  if (error) {
    console.error("[mis tareas] no se pudieron leer", error.message);
    return (
      <div role="alert" className="mt-8 rounded-3xl border border-line-strong p-8">
        <h2 className="display text-[1.8rem]">No pudimos cargar tus tareas</h2>
        <p className="mt-3 text-muted">
          Lo que ya entregaste está guardado. Recarga la página en un momento.
        </p>
      </div>
    );
  }

  const enrolled = (overview.data ?? []) as Overview[];
  const closed = new Set(
    enrolled.flatMap((e) => e.progressSummary?.closedModules ?? []),
  );
  const subs = new Map(
    (submissions.data ?? []).map((s) => [s.assignment_id, s]),
  );
  const active = new Set(
    enrolled.filter((e) => e.status === "active").map((e) => e.course.id),
  );
  // La base solo recibe entregas de cursos activos y de módulos abiertos.
  const canSend = (a: AssignmentRow) =>
    active.has(a.course_id) && !(a.module_id && closed.has(a.module_id));
  // Lo entregado siempre se ve, aunque el curso haya terminado o el módulo esté cerrado.
  const all = assignments.data ?? [];
  const open = all.filter((a) => subs.has(a.id) || canSend(a));
  const later = all.filter(
    (a) => active.has(a.course_id) && !subs.has(a.id) && !canSend(a),
  );

  const keys = open.flatMap((a) => subs.get(a.id)?.file_key ?? []);
  const signed = keys.length
    ? await supabase.storage
        .from("assignment-submissions")
        .createSignedUrls(keys, 3600)
    : null;
  if (signed?.error)
    console.error("[mis tareas] no se pudieron abrir los archivos", signed.error.message);
  const urls = new Map(
    (signed?.data ?? []).map((f) => [f.path, f.signedUrl || null]),
  );

  const tasks = open
    .map((a) => {
      const s = subs.get(a.id);
      const teacherId = enrolled.find((e) => e.course.id === a.course_id)?.course
        .teacherId;
      const task = toMyTask(a, s, {
        now,
        canSend: canSend(a),
        teacher: teachers.find((t) => t.id === teacherId)?.name ?? null,
        fileUrl: (s?.file_key && urls.get(s.file_key)) || null,
      });
      return { task, order: taskOrder(a, s, task, now) };
    })
    .sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1])
    .map((x) => x.task);

  const laterText = later.length
    ? later.length === 1
      ? "1 tarea más se abrirá con su módulo."
      : `${later.length} tareas más se abrirán con sus módulos.`
    : null;

  if (!tasks.length)
    return (
      <div className="mt-8 flex flex-col items-start gap-6 rounded-[32px] border border-line bg-ink-soft p-7 md:p-11">
        <h2 className="display text-[clamp(1.8rem,4vw,2.6rem)]">
          {laterText ? "Todavía no se abren" : "No tienes tareas por ahora"}
        </h2>
        <p className="max-w-md text-lg text-muted">
          {laterText ?? "Cuando tu maestro publique una, aparecerá aquí."}
        </p>
        <Link href="/panel/cursos" className="btn btn-ghost">
          Ver mis cursos
        </Link>
      </div>
    );

  const missing =
    wanted && !tasks.some((t) => t.id === wanted)
      ? later.some((a) => a.id === wanted)
        ? "La tarea que buscabas se abrirá con su módulo."
        : "La tarea que buscabas ya no está disponible."
      : null;
  return (
    <MyTasksView
      tasks={tasks}
      userId={userId}
      later={laterText}
      missing={missing}
    />
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="mt-10 animate-pulse">
      <div className="flex gap-5 overflow-hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="aspect-[1.6] w-48 shrink-0 rounded-xl bg-surface" />
        ))}
      </div>
      <div className="mt-12 h-[28rem] rounded-[32px] bg-surface" />
    </div>
  );
}

export default function MyTasksPage({ searchParams }: PageProps<"/panel/tareas">) {
  return (
    <>
      <h1 className="display text-[clamp(2.3rem,6vw,4rem)]">Mis tareas</h1>
      <Suspense fallback={<Skeleton />}>
        <Tasks searchParams={searchParams} />
      </Suspense>
    </>
  );
}
