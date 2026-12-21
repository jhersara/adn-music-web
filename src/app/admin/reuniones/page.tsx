import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DoorOpen, ShieldCheck, Users, Video } from "lucide-react";
import {
  CopyField,
  ShareButton,
  type ShareRoom,
} from "@/components/admin/meeting-share";
import { NewMeetingRoom } from "@/components/admin/meetings";
import { RowAction } from "@/components/admin/row-action";
import {
  Badge,
  EmptyState,
  PageHeader,
  PageSkeleton,
} from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/guard";
import { setMeetingRoomState } from "@/lib/admin/meeting-actions";
import { livekitReady, meetingRoomName, rooms } from "@/lib/livekit";
import { guestToken, linkReady, siteOrigin } from "@/lib/meeting-link";

export const metadata: Metadata = { title: "Salas de reunión" };

type Row = {
  id: string;
  name: string;
  description: string | null;
  startsAt: string | null;
  endsAt: string | null;
  admissionMode: string;
  status: string;
  guestInviteEnabled: boolean;
  guestInviteExpiresAt: string | null;
  host: { id: string; name: string } | null;
  participants: { userId: string; status: string }[];
};
type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
};
type Live = { count: number; waiting: number; names: string[] };

const TZ = "America/Bogota";
const nowMs = () => Date.now();
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("es-CO", { timeZone: TZ, ...o });
const time = (iso: string) => fmt(iso, { hour: "numeric", minute: "2-digit" });
const dayKey = (ms: number) =>
  new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });

/** "Hoy", "Mañana" o "jue 26 dic." en hora de Colombia. */
function dayLabel(iso: string, now: number) {
  const k = dayKey(new Date(iso).getTime());
  if (k === dayKey(now)) return "Hoy";
  if (k === dayKey(now + 86_400_000)) return "Mañana";
  return fmt(iso, { weekday: "short", day: "numeric", month: "short" });
}
function duration(a: string | null, b: string | null) {
  if (!a || !b) return null;
  const m = Math.round(
    (new Date(b).getTime() - new Date(a).getTime()) / 60_000,
  );
  const h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
}
const initials = (n: string) =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

/** Quiénes están ahora en cada sala (según LiveKit). Si LiveKit no responde, la página sigue sin ese dato. */
async function liveRooms(ids: string[]): Promise<Map<string, Live>> {
  const out = new Map<string, Live>();
  if (!livekitReady() || !ids.length) return out;
  try {
    const open = (await rooms().listRooms(ids.map(meetingRoomName))).filter(
      (r) => r.numParticipants > 0,
    );
    await Promise.all(
      open.map(async (r) => {
        const people = await rooms().listParticipants(r.name);
        const waiting = people.filter((p) => {
          try {
            return (
              (JSON.parse(p.metadata || "{}") as { waiting?: boolean })
                .waiting === true
            );
          } catch {
            return false;
          }
        });
        out.set(r.name.replace(/^reunion-/, ""), {
          count: people.length - waiting.length,
          waiting: waiting.length,
          names: people
            .filter((p) => !waiting.includes(p))
            .map((p) => p.name || "?"),
        });
      }),
    );
  } catch {
    // Sin datos en vivo.
  }
  return out;
}

async function Rooms() {
  const { supabase } = await requireAdmin();
  const [roomsRes, users, nonces, origin] = await Promise.all([
    supabase.rpc("get_admin_meeting_rooms"),
    supabase.rpc("get_admin_users", { p_search: null, p_role: null }),
    supabase
      .from("meeting_rooms")
      .select("id, guest_invite_nonce")
      .not("guest_invite_nonce", "is", null),
    siteOrigin(),
  ]);
  const list = (roomsRes.data ?? []) as Row[];
  const people = ((users.data ?? []) as AdminUser[])
    .filter((u) => u.isActive)
    .map(({ id, name, email, role }) => ({ id, name, email, role }));
  const hosts = people.filter(
    (p) => p.role === "teacher" || p.role === "admin",
  );
  const nonceOf = new Map(
    (nonces.data ?? []).map((r) => [
      r.id as string,
      r.guest_invite_nonce as string,
    ]),
  );
  const now = nowMs();

  const isPast = (r: Row) =>
    r.status === "ended" ||
    r.status === "cancelled" ||
    (r.endsAt !== null && new Date(r.endsAt).getTime() + 3 * 3_600_000 < now);
  const active = list.filter((r) => !isPast(r));
  const live = await liveRooms(active.map((r) => r.id));

  const share = (r: Row): ShareRoom => {
    const nonce = nonceOf.get(r.id);
    const open =
      r.guestInviteEnabled &&
      nonce &&
      linkReady() &&
      (!r.guestInviteExpiresAt ||
        new Date(r.guestInviteExpiresAt).getTime() > now);
    return {
      id: r.id,
      name: r.name,
      when: r.startsAt
        ? fmt(r.startsAt, {
            weekday: "long",
            day: "numeric",
            month: "long",
            hour: "numeric",
            minute: "2-digit",
          })
        : null,
      manual: r.admissionMode === "manual",
      memberUrl: `${origin}/reunion/${r.id}`,
      guest: open
        ? {
            url: `${origin}/r/${guestToken(r.id, nonce)}`,
            expires: r.guestInviteExpiresAt
              ? fmt(r.guestInviteExpiresAt, {
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                })
              : null,
          }
        : null,
    };
  };

  const inLive = active.filter((r) => live.has(r.id));
  const next = active
    .filter((r) => !live.has(r.id))
    .sort((a, b) => (a.startsAt ?? "9999").localeCompare(b.startsAt ?? "9999"));
  const past = list.filter(isPast);
  const invited = (r: Row) =>
    r.participants.filter(
      (p) =>
        p.userId !== r.host?.id &&
        p.status !== "removed" &&
        p.status !== "rejected",
    ).length;

  return (
    <>
      <div className="mb-6">
        <NewMeetingRoom people={people} hosts={hosts} />
      </div>

      {inLive.map((r) => {
        const l = live.get(r.id)!;
        return (
          <section
            key={r.id}
            aria-label={`En vivo: ${r.name}`}
            className="mb-4 rounded-[28px] bg-brand p-6 text-on-brand md:p-8"
          >
            <p className="inline-flex items-center gap-2 rounded-full bg-on-brand/15 px-3 py-1 text-xs font-black tracking-wider uppercase">
              <span
                className="size-2 animate-pulse rounded-full bg-on-brand"
                aria-hidden="true"
              />{" "}
              En vivo ahora
            </p>
            <h2 className="mt-4 text-[clamp(1.9rem,4.5vw,3.25rem)] leading-[0.95] font-black tracking-[-0.03em] uppercase">
              {r.name}
            </h2>
            <p className="mt-3 text-sm font-semibold opacity-80">
              Anfitrión: {r.host?.name ?? "—"} · {l.count} en la sala ·{" "}
              {invited(r)} invitados
            </p>
            {l.names.length > 0 && (
              <ul className="mt-5 flex -space-x-2" aria-label="En la sala">
                {l.names.slice(0, 6).map((n, i) => (
                  <li
                    key={`${n}-${i}`}
                    title={n}
                    className="grid size-9 place-items-center rounded-full bg-ink text-[11px] font-bold text-paper ring-2 ring-brand"
                  >
                    {initials(n)}
                  </li>
                ))}
                {l.names.length > 6 && (
                  <li className="grid size-9 place-items-center rounded-full bg-ink text-[11px] font-bold text-paper ring-2 ring-brand">
                    +{l.names.length - 6}
                  </li>
                )}
              </ul>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href={`/reunion/${r.id}`}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-on-brand px-6 text-sm font-black text-brand"
              >
                <Video size={17} aria-hidden="true" /> Entrar a la sala
              </Link>
              {l.waiting > 0 ? (
                <Link
                  href={`/reunion/${r.id}`}
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-on-brand/40 px-6 text-sm font-bold"
                >
                  <DoorOpen size={17} aria-hidden="true" /> {l.waiting}{" "}
                  {l.waiting === 1 ? "espera" : "esperan"} para entrar
                </Link>
              ) : (
                <ShareButton
                  room={share(r)}
                  label="Compartir"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-on-brand/40 px-6 text-sm font-bold"
                />
              )}
            </div>
          </section>
        );
      })}

      <h2 className="mt-10 mb-3 text-xs font-bold tracking-[0.12em] text-muted uppercase">
        Próximas
      </h2>
      {next.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {next.map((r) => {
            const s = share(r);
            const dur = duration(r.startsAt, r.endsAt);
            return (
              <li
                key={r.id}
                className="flex flex-col rounded-3xl border border-line bg-ink-soft"
              >
                <div className="flex gap-4 p-5">
                  <span className="grid w-16 shrink-0 place-items-center self-start rounded-2xl border border-line-strong py-2.5 text-center">
                    {r.startsAt ? (
                      <>
                        <span className="text-[10px] font-bold tracking-wider text-muted uppercase">
                          {fmt(r.startsAt, { weekday: "short" }).replace(
                            ".",
                            "",
                          )}
                        </span>
                        <span className="text-xl leading-none font-black">
                          {fmt(r.startsAt, { day: "numeric" })}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] font-bold text-muted uppercase">
                        Sin fecha
                      </span>
                    )}
                  </span>
                  <div className="min-w-0">
                    {r.startsAt && (
                      <p className="text-xs font-bold text-muted">
                        {dayLabel(r.startsAt, now)} · {time(r.startsAt)}
                        {dur && ` · ${dur}`}
                      </p>
                    )}
                    <h3 className="mt-1 leading-snug font-bold">{r.name}</h3>
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                      {r.admissionMode === "manual" ? (
                        <ShieldCheck size={13} aria-hidden="true" />
                      ) : (
                        <DoorOpen size={13} aria-hidden="true" />
                      )}
                      {r.admissionMode === "manual"
                        ? "El anfitrión aprueba la entrada"
                        : "Entrada directa"}
                      <span aria-hidden="true">·</span>
                      <Users size={13} aria-hidden="true" /> {invited(r)}{" "}
                      invitados
                      <span aria-hidden="true">·</span>{" "}
                      {r.host?.name ?? "Sin anfitrión"}
                    </p>
                  </div>
                </div>
                <div className="mt-auto grid grid-cols-[minmax(0,1fr)] gap-3 border-t border-line p-4">
                  {s.guest ? (
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                      <CopyField url={s.guest.url} />
                      <p className="text-xs text-muted">
                        Abierto a personas sin cuenta
                        {s.guest.expires
                          ? ` · vence el ${s.guest.expires}`
                          : ""}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted">
                      Solo entran los invitados de la academia, con su cuenta.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/reunion/${r.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper px-3.5 text-xs font-bold text-ink"
                    >
                      <Video size={14} aria-hidden="true" /> Entrar
                    </Link>
                    <ShareButton
                      room={s}
                      label={s.guest ? "Compartir" : "Crear enlace"}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3.5 text-xs font-bold hover:bg-surface-2"
                    />
                    <span className="ml-auto">
                      <RowAction
                        action={setMeetingRoomState}
                        fields={{ id: r.id, op: "cancel" }}
                        confirm={`¿Cancelar «${r.name}»? Los invitados ya no podrán entrar.`}
                        tone="danger"
                      >
                        Cancelar
                      </RowAction>
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="No hay reuniones programadas">
          Crea una sala para reuniones de maestros, ensayos o charlas abiertas.
        </EmptyState>
      )}

      {past.length > 0 && (
        <section aria-label="Pasadas" className="mt-10 max-w-3xl">
          <h2 className="mb-3 text-xs font-bold tracking-[0.12em] text-muted uppercase">
            Pasadas
          </h2>
          <ul className="divide-y divide-line rounded-3xl border border-line">
            {past.map((r) => {
              const [label, tone] =
                r.status === "cancelled"
                  ? (["Cancelada", "danger"] as const)
                  : r.status === "ended"
                    ? (["Terminada", "neutral"] as const)
                    : (["Pasó la hora", "neutral"] as const);
              return (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-3 px-5 py-4 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {r.name}
                    </span>
                    <span className="text-xs text-muted">
                      {r.startsAt
                        ? `${fmt(r.startsAt, { weekday: "short", day: "numeric", month: "short" })} · `
                        : ""}
                      {r.host?.name ?? "Sin anfitrión"}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    {r.status === "ended" && (
                      <RowAction
                        action={setMeetingRoomState}
                        fields={{ id: r.id, op: "reopen" }}
                        tone="brand"
                      >
                        Reabrir
                      </RowAction>
                    )}
                    <Badge tone={tone}>{label}</Badge>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

export default function MeetingsPage() {
  return (
    <>
      <PageHeader
        title="Salas de reunión"
        description="Reuniones de maestros, ensayos y charlas abiertas. Comparte un enlace y la gente entra desde el navegador, con o sin cuenta."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Rooms />
      </Suspense>
    </>
  );
}
