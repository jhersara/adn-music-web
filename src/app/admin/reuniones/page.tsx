import type { Metadata } from "next";
import { Suspense } from "react";
import { NewMeetingRoom } from "@/components/admin/meetings";
import { RowAction } from "@/components/admin/row-action";
import { Badge, EmptyState, PageHeader, PageSkeleton, Stat } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { setMeetingRoomState } from "@/lib/admin/meeting-actions";
import { date, number } from "@/lib/admin/shared";

export const metadata: Metadata = { title: "Salas de reunión" };

type Room = {
  id: string;
  name: string;
  description: string | null;
  startsAt: string | null;
  endsAt: string | null;
  accessCode: string;
  admissionMode: string;
  status: string;
  host: { name: string; email: string } | null;
  participants: { id: string; status: string; participant: { name: string; email: string; role: string } }[];
};
type AdminUser = { id: string; name: string; email: string; role: string; isActive: boolean };

const STATUS: Record<string, [string, "brand" | "success" | "neutral" | "danger"]> = {
  scheduled: ["Programada", "brand"],
  live: ["En vivo", "success"],
  ended: ["Terminada", "neutral"],
  cancelled: ["Cancelada", "danger"],
};
const PART: Record<string, string> = { invited: "Invitado", waiting: "En espera", admitted: "Admitido", rejected: "Rechazado", removed: "Retirado" };

async function Rooms() {
  const { supabase } = await requireAdmin();
  const [rooms, users] = await Promise.all([supabase.rpc("get_admin_meeting_rooms"), supabase.rpc("get_admin_users", { p_search: null, p_role: null })]);
  const list = (rooms.data ?? []) as Room[];
  const people = ((users.data ?? []) as AdminUser[]).filter((u) => u.isActive).map(({ id, name, email, role }) => ({ id, name, email, role }));
  const hosts = people.filter((p) => p.role === "teacher" || p.role === "admin");
  const upcoming = list.filter((r) => r.status === "scheduled" || r.status === "live");

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="grid flex-1 gap-4 sm:grid-cols-3">
          <Stat label="Próximas o en vivo" value={number(upcoming.length)} />
          <Stat label="Terminadas" value={number(list.filter((r) => r.status === "ended").length)} />
          <Stat label="Canceladas" value={number(list.filter((r) => r.status === "cancelled").length)} />
        </div>
      </div>
      <div className="mb-6">
        <NewMeetingRoom people={people} hosts={hosts} />
      </div>

      {list.length ? (
        <ul className="grid gap-3">
          {list.map((r) => {
            const [label, tone] = STATUS[r.status] ?? [r.status, "neutral" as const];
            const guests = r.participants.filter((p) => p.participant?.email !== r.host?.email);
            return (
              <li key={r.id}>
                <details className="rounded-2xl border border-line bg-ink-soft open:border-line-strong">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-5 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0">
                      <p className="font-bold">{r.name}</p>
                      <p className="text-sm text-muted">
                        {r.startsAt ? date(r.startsAt, true) : "Sin fecha"} · Anfitrión: {r.host?.name ?? "—"} · {guests.length} invitados
                      </p>
                    </div>
                    <Badge tone={tone}>{label}</Badge>
                  </summary>
                  <div className="grid gap-4 border-t border-line p-5 text-sm">
                    {r.description && <p className="whitespace-pre-line text-muted">{r.description}</p>}
                    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[160px_1fr]">
                      <dt className="text-muted">Código de acceso</dt>
                      <dd className="font-mono">{r.accessCode}</dd>
                      <dt className="text-muted">Entrada</dt>
                      <dd>{r.admissionMode === "manual" ? "El anfitrión aprueba a cada invitado" : "Directa para invitados"}</dd>
                      {r.endsAt && (
                        <>
                          <dt className="text-muted">Termina</dt>
                          <dd>{date(r.endsAt, true)}</dd>
                        </>
                      )}
                    </dl>
                    {guests.length > 0 && (
                      <ul className="flex flex-wrap gap-2">
                        {guests.map((p) => (
                          <li key={p.id} className="rounded-full border border-line px-3 py-1 text-xs">
                            {p.participant?.name} <span className="text-muted">· {PART[p.status] ?? p.status}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex gap-4">
                      {r.status === "scheduled" || r.status === "live" ? (
                        <RowAction action={setMeetingRoomState} fields={{ id: r.id, op: "cancel" }} confirm={`¿Cancelar «${r.name}»? Los invitados ya no podrán entrar.`} tone="danger">
                          Cancelar sala
                        </RowAction>
                      ) : (
                        <RowAction action={setMeetingRoomState} fields={{ id: r.id, op: "reopen" }} tone="brand">
                          Reabrir sala
                        </RowAction>
                      )}
                    </div>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="No hay salas todavía">Crea una sala para reuniones de maestros, ensayos o encuentros con estudiantes.</EmptyState>
      )}
    </>
  );
}

export default function MeetingsPage() {
  return (
    <>
      <PageHeader
        title="Salas de reunión"
        description="Programa reuniones, elige quién dirige y a quién invitar. La videollamada se activa cuando conectemos LiveKit; mientras tanto puedes organizar las salas y sus invitados."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Rooms />
      </Suspense>
    </>
  );
}
