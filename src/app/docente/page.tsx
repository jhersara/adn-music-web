import { joinHref } from "@/lib/classroom-link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { courseImage } from "@/components/catalog/course-card";
import {
  dayKey,
  type HomeTodo,
  TeacherHomeView,
} from "@/components/teacher/home-view";
import { labelFor } from "@/lib/courses";
import { SECTION_DEFAULTS } from "@/lib/home-sections";
import {
  getInstruments,
  instrumentOf,
  instrumentPhoto,
} from "@/lib/instruments";
import { profileMissing, teacherPortal } from "@/lib/teacher";

export const metadata: Metadata = {
  title: "Panel del maestro",
  robots: { index: false },
};

type Session = {
  id: string;
  title: string;
  starts_at: string;
  meeting_url: string | null;
  status: string;
  course: { title: string } | null;
  student: { name: string } | null;
};
type CourseInfo = {
  id: string;
  image_url: string | null;
  category: string;
  instrument: string | null;
  ownership: string;
};

const nowMs = () => Date.now();
const fallbackPhoto = SECTION_DEFAULTS.learn.cards[0].photo;

async function Overview() {
  const { supabase, userId, profile, portal } = await teacherPortal("/docente");
  const now = nowMs();
  const courseIds = portal.courses.map((c) => c.id);
  const [
    { data: sessions },
    { data: info },
    { data: subs },
    { data: finance },
    { data: me },
    instruments,
    { data: waiting },
  ] = await Promise.all([
    supabase
      .from("class_sessions")
      .select(
        "id,title,starts_at,meeting_url,status,course:courses!fk_class_sessions_course_id(title),student:profiles!fk_class_sessions_student_id(name)",
      )
      .gte("starts_at", new Date(now - 60 * 60 * 1000).toISOString())
      .neq("status", "cancelled")
      .order("starts_at")
      .limit(6)
      .returns<Session[]>(),
    courseIds.length
      ? supabase
          .from("courses")
          .select("id,image_url,category,instrument,ownership")
          .in("id", courseIds)
          .returns<CourseInfo[]>()
      : Promise.resolve({ data: [] as CourseInfo[] }),
    courseIds.length
      ? supabase
          .from("assignment_submissions")
          .select("status,assignment:assignments!inner(course_id)")
          .in("assignment.course_id", courseIds)
          .in("status", ["submitted", "late"])
          .returns<{ status: string }[]>()
      : Promise.resolve({ data: [] as { status: string }[] }),
    supabase.rpc("get_teacher_finance"),
    supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", userId)
      .maybeSingle<{ avatar_url: string | null }>(),
    getInstruments(),
    supabase.rpc("get_pending_certificates"),
  ]);

  const active = (courseId: string) =>
    portal.enrollments.filter(
      (e) => e.courseId === courseId && e.status === "active",
    ).length;
  const activeTotal = new Set(
    portal.enrollments
      .filter((e) => e.status === "active")
      .map((e) => e.student.id),
  ).size;
  const list = sessions ?? [];
  const next = list[0];
  const todayCount = list.filter(
    (s) => dayKey(new Date(s.starts_at).getTime()) === dayKey(now),
  ).length;
  const avatar = courseImage(me?.avatar_url ?? null);

  const courses = portal.courses.map((c) => {
    const row = info?.find((i) => i.id === c.id);
    const inst = row ? instrumentOf(row, instruments) : undefined;
    return {
      id: c.id,
      title: c.title,
      status: c.status,
      students: active(c.id),
      // Los cursos propios se editan en «Mis cursos»; los de la academia llevan a sus estudiantes.
      href:
        row?.ownership === "teacher"
          ? `/docente/cursos/${c.id}`
          : `/docente/estudiantes#curso-${c.id}`,
      cover:
        courseImage(row?.image_url ?? null) ??
        instrumentPhoto(inst) ??
        fallbackPhoto,
      instrument: inst?.name ?? (row ? labelFor.category(row.category) : ""),
    };
  });

  // Lo que el maestro tiene pendiente, con datos reales.
  const toGrade = subs?.length ?? 0;
  const missing = profileMissing(profile);
  const hasMethod = Boolean(
    (finance as { payment_method: unknown } | null)?.payment_method,
  );
  const certificates = (waiting ?? []) as { course_id: string }[];
  const todos: HomeTodo[] = [
    ...(certificates.length
      ? [
          {
            text:
              certificates.length === 1
                ? "1 certificado espera tu aprobación"
                : `${certificates.length} certificados esperan tu aprobación`,
            href: `/docente/avance?curso=${certificates[0].course_id}`,
            hot: true,
          },
        ]
      : []),
    ...(toGrade
      ? [
          {
            text: `${toGrade} ${toGrade === 1 ? "entrega" : "entregas"} por calificar`,
            href: "/docente/tareas",
            hot: true,
          },
        ]
      : []),
    ...(missing.length
      ? [
          {
            text: `Completa tu perfil (${missing.join(", ")}) para enviar evidencias de clase y recibir pagos`,
            href: "/docente/perfil",
            hot: true,
          },
        ]
      : []),
    ...(finance && !hasMethod
      ? [
          {
            text: "Agrega tu cuenta (Nequi o banco) para recibir tus pagos",
            href: "/docente/pagos",
          },
        ]
      : []),
  ];

  return (
    <TeacherHomeView
      now={now}
      name={profile.name ?? ""}
      avatar={avatar}
      courses={courses}
      activeTotal={activeTotal}
      todayCount={todayCount}
      todos={todos}
      canCreate={profile.can_create_courses}
      next={
        next
          ? {
              id: next.id,
              title: next.title,
              startsAt: new Date(next.starts_at).getTime(),
              meetingUrl: joinHref(next.id, next.meeting_url),
              subtitle:
                next.course?.title ??
                (next.student
                  ? `Clase personalizada · ${next.student.name}`
                  : "Clase"),
            }
          : null
      }
    />
  );
}

export default function TeacherHome() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-[32px] bg-surface" />
      }
    >
      <Overview />
    </Suspense>
  );
}
