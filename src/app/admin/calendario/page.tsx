import type { Metadata } from "next";
import { Suspense } from "react";
import { Schedule, Upcoming } from "@/components/calendar/schedule";
import { PageHeader, PageSkeleton, Stat } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { number } from "@/lib/admin/shared";
import { calendarRange, dayStartIso, sessionEvent, type CalendarEvent } from "@/lib/calendar";

export const metadata: Metadata = { title: "Calendario" };

type Session = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  status: string;
  student_id: string | null;
  teacher_id: string | null;
  course: { title: string } | null;
  teacher: { name: string } | null;
  student: { name: string } | null;
};
type Room = { id: string; name: string; startsAt: string | null; endsAt: string | null; status: string; host: { name: string } | null };
type AdminUser = { id: string; name: string; role: string; isActive: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nowMs = () => Date.now();

async function AdminCalendar({ searchParams }: { searchParams: PageProps<"/admin/calendario">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const now = nowMs();
  const range = calendarRange(sp, now);
  const teacher = typeof sp.maestro === "string" && UUID.test(sp.maestro) ? sp.maestro : undefined;
  const from = dayStartIso(range.from);
  const to = dayStartIso(range.to);

  let query = supabase
    .from("class_sessions")
    .select(
      "id,title,starts_at,ends_at,status,student_id,teacher_id,course:courses!fk_class_sessions_course_id(title),teacher:profiles!fk_class_sessions_teacher_id(name),student:profiles!fk_class_sessions_student_id(name)",
    )
    .gte("starts_at", from)
    .lt("starts_at", to)
    .order("starts_at")
    .limit(1000);
  if (teacher) query = query.eq("teacher_id", teacher);

  const [sessions, rooms, users] = await Promise.all([
    query.returns<Session[]>(),
    supabase.rpc("get_admin_meeting_rooms"),
    supabase.rpc("get_admin_users", { p_search: null, p_role: "teacher" }),
  ]);
  const list = sessions.data ?? [];
  const teachers = ((users.data ?? []) as AdminUser[]).filter((u) => u.role === "teacher").sort((a, b) => a.name.localeCompare(b.name, "es"));
  const meetings = teacher
    ? []
    : ((rooms.data ?? []) as Room[]).filter((r) => r.startsAt && r.startsAt >= from && r.startsAt < to);

  const events: CalendarEvent[] = [
    ...list.map((s) =>
      sessionEvent(s, now, {
        flagOverdue: true,
        detail: [s.teacher?.name, s.student ? `con ${s.student.name}` : s.course?.title].filter(Boolean).join(" · ") || undefined,
      }),
    ),
    ...meetings.map((r) => ({
      id: `m-${r.id}`,
      title: r.name,
      start: r.startsAt!,
      end: r.endsAt,
      kind: "meeting" as const,
      state: r.status === "cancelled" ? ("cancelled" as const) : r.status === "ended" ? ("done" as const) : undefined,
      detail: r.host?.name ? `Anfitrión: ${r.host.name}` : undefined,
      href: "/admin/reuniones",
    })),
  ];

  const pendingClose = list.filter((s) => s.status === "scheduled" && new Date(s.ends_at).getTime() < now);
  const scheduled = list.filter((s) => s.status === "scheduled" && new Date(s.ends_at).getTime() >= now).length;
  const given = list.filter((s) => s.status === "completed").length;
  const cancelled = list.filter((s) => s.status === "cancelled").length;
  const period = range.view === "mes" ? "en este mes" : "en esta semana";

  return (
    <div className="grid gap-8">
      <form method="get" className="flex flex-wrap items-end gap-3" role="search" aria-label="Filtrar el calendario">
        <input type="hidden" name="vista" value={range.view} />
        <input type="hidden" name="fecha" value={range.focus} />
        <div className="grid gap-1">
          <label htmlFor="f-maestro" className="text-xs font-semibold text-muted">
            Maestro
          </label>
          <select id="f-maestro" name="maestro" defaultValue={teacher ?? ""} className="h-10 min-w-56 rounded-xl border border-line-strong bg-surface px-3 text-sm focus:border-paper focus:outline-none">
            <option value="">Todos los maestros</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.isActive ? "" : " (inactivo)"}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-ghost btn-sm">Filtrar</button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={`Programadas ${period}`} value={number(scheduled)} />
        <Stat label="Dadas" value={number(given)} />
        <Stat label="Por cerrar" value={number(pendingClose.length)} hint="Ya pasaron y el maestro no las marcó como dadas" />
        <Stat label="Canceladas" value={number(cancelled)} />
      </div>

      <Schedule range={range} events={events} basePath="/admin/calendario" keep={{ maestro: teacher }} nowMs={now} />

      {pendingClose.length > 0 && (
        <Upcoming
          title="Clases por cerrar"
          empty=""
          events={pendingClose.slice(0, 12).map((s) => sessionEvent(s, now, { flagOverdue: true, detail: s.teacher?.name ?? undefined }))}
        />
      )}
    </div>
  );
}

export default function AdminCalendarPage({ searchParams }: PageProps<"/admin/calendario">) {
  return (
    <>
      <PageHeader
        title="Calendario"
        description="Todas las clases de la academia y las salas de reunión. Las clases con borde naranja ya pasaron y el maestro no las ha marcado como dadas."
      />
      <Suspense fallback={<PageSkeleton />}>
        <AdminCalendar searchParams={searchParams} />
      </Suspense>
    </>
  );
}
