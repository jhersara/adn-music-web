"use client";

import { isExternal } from "@/lib/classroom-link";
import Link from "next/link";
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CalendarCheck,
  Check,
  ClipboardList,
  Clock,
  FileText,
  MapPin,
  Pencil,
  Users,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { saveSession } from "@/lib/teacher-actions";
import type { PanelState } from "@/lib/panel-actions";
import {
  TONE,
  duration,
  hasStarted,
  hhmm,
  hourLabel,
  hourRange,
  isLive,
  isOverdue,
  longDay,
  type AgendaCourse,
  type AgendaEvent,
  type AgendaStatus,
  type AgendaStudent,
  type Now,
} from "@/lib/agenda";

/** Panel lateral en pantalla grande, hoja inferior en celular. Escape o clic afuera lo cierran. */
export function Panel({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onClose}
        className="absolute inset-0 bg-ink/70 backdrop-blur-[2px]"
      />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="absolute inset-x-0 bottom-0 max-h-[88dvh] animate-rise overflow-y-auto rounded-t-3xl border border-line-strong bg-surface p-5 shadow-2xl outline-none md:inset-x-auto md:top-4 md:right-4 md:bottom-4 md:max-h-none md:w-[27rem] md:rounded-3xl md:p-6"
      >
        <div
          className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong md:hidden"
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-paper"
        >
          <X size={18} aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function StatusTag({ e, now }: { e: AgendaEvent; now: Now }) {
  const tag = "rounded-full px-2 py-0.5 text-[11px] font-bold";
  if (e.kind === "entrega")
    return (
      <span className={`${tag} border border-dashed border-line-strong`}>
        Entrega
      </span>
    );
  if (isLive(e, now))
    return <span className={`${tag} bg-brand text-on-brand`}>En curso</span>;
  if (isOverdue(e, now))
    return (
      <span className={`${tag} border border-brand text-brand`}>
        Sin marcar
      </span>
    );
  if (e.status === "cancelada")
    return <span className={`${tag} bg-surface-3 text-muted`}>Cancelada</span>;
  if (e.status === "dada")
    return <span className={`${tag} bg-surface-3 text-muted`}>Dada</span>;
  return null;
}

export function whoLabel(e: AgendaEvent, course?: AgendaCourse) {
  if (e.kind === "individual")
    return `Individual · ${e.student ?? "estudiante"}`;
  const n = course?.students.length ?? 0;
  return `Grupal · ${n} ${n === 1 ? "estudiante" : "estudiantes"}`;
}

/** Detalle de una clase con sus acciones reales. */
export function EventDetail({
  e,
  course,
  now,
  onStatus,
}: {
  e: AgendaEvent;
  course?: AgendaCourse;
  now: Now;
  onStatus: (e: AgendaEvent, status: AgendaStatus) => void;
}) {
  const overdue = isOverdue(e, now);
  const live = isLive(e, now);
  const scheduled = e.status === "programada";
  const upcoming = scheduled && !hasStarted(e, now);
  const row = "flex items-start gap-3 text-sm";
  const icon = "mt-0.5 shrink-0 text-muted";
  return (
    <div className="grid gap-5">
      <div className="pr-10">
        <p className="flex flex-wrap items-center gap-2 text-xs font-bold tracking-[0.1em] text-muted uppercase">
          {course && (
            <span
              className={`size-2.5 rounded-full ${TONE[course.tone].bar}`}
              aria-hidden="true"
            />
          )}
          {course?.title ?? "Clase"}
          <StatusTag e={e} now={now} />
        </p>
        <h3
          className={`display mt-2 text-[1.9rem] leading-[0.95] break-words ${e.status === "cancelada" ? "line-through opacity-60" : ""}`}
        >
          {e.title}
        </h3>
      </div>
      <ul className="grid gap-3">
        <li className={row}>
          <CalendarCheck size={18} className={icon} aria-hidden="true" />
          <span className="first-letter:uppercase">{longDay(e.day)}</span>
        </li>
        <li className={row}>
          <Clock size={18} className={icon} aria-hidden="true" />
          <span>
            {hourRange(e)} · {duration(e.mins)}
          </span>
        </li>
        <li className={row}>
          <Users size={18} className={icon} aria-hidden="true" />
          <span>
            {whoLabel(e, course)}
            {e.kind === "grupal" && course && course.students.length > 0 && (
              <span className="block text-muted">
                {course.students.join(", ")}
              </span>
            )}
          </span>
        </li>
        <li className={row}>
          {e.link ? (
            <Video size={18} className={icon} aria-hidden="true" />
          ) : (
            <MapPin size={18} className={icon} aria-hidden="true" />
          )}
          <span className="min-w-0 break-words">
            {e.link ? (
              isExternal(e.link) ? (
                "Videollamada externa"
              ) : (
                "Aula virtual de ADN Music"
              )
            ) : e.location ? (
              e.location
            ) : (
              <span className="text-muted">Sin enlace de videollamada</span>
            )}
            {e.link && e.location && (
              <span className="block text-muted">{e.location}</span>
            )}
          </span>
        </li>
        {e.note && (
          <li className={row}>
            <FileText size={18} className={icon} aria-hidden="true" />
            <span className="min-w-0 break-words whitespace-pre-line text-muted">
              {e.note}
            </span>
          </li>
        )}
      </ul>

      {overdue && (
        <p className="rounded-2xl border border-brand/50 bg-brand-soft p-3.5 text-sm">
          Esta clase ya pasó y no está marcada. Márcala como dada y toma la
          asistencia para reportar la evidencia y poder cobrarla.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {(live || upcoming) && e.link && (
          <a
            href={e.link}
            {...(isExternal(e.link)
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
            className="btn btn-primary btn-sm"
          >
            <Video size={16} aria-hidden="true" />{" "}
            {isExternal(e.link) ? "Entrar a la clase" : "Entrar al aula"}
          </a>
        )}
        {(overdue || live) && (
          <button
            type="button"
            onClick={() => onStatus(e, "dada")}
            className={`btn btn-sm ${live && e.link ? "btn-ghost" : "btn-primary"}`}
          >
            <Check size={16} aria-hidden="true" /> Marcar como dada
          </button>
        )}
        {upcoming && (
          <Link href={e.href} className="btn btn-ghost btn-sm">
            <Pencil size={15} aria-hidden="true" /> Editar
          </Link>
        )}
        {!upcoming && e.status !== "cancelada" && (
          <Link href={e.href} className="btn btn-ghost btn-sm">
            <ClipboardList size={15} aria-hidden="true" /> Asistencia
          </Link>
        )}
        {upcoming && (
          <button
            type="button"
            onClick={() => onStatus(e, "cancelada")}
            className="btn btn-ghost btn-sm"
          >
            Cancelar clase
          </button>
        )}
      </div>
    </div>
  );
}

const DURATIONS = [30, 45, 60, 90, 120];
const input =
  "w-full rounded-xl border border-line-strong bg-ink px-3 py-2.5 text-sm focus:border-paper focus:outline-none";
const lbl = "text-xs font-semibold text-muted";

/** Programar una clase: llega con el día y la hora que el maestro tocó en la agenda. Guarda de verdad (saveSession). */
export function CreateForm({
  day,
  start,
  today,
  courses,
  students,
  onDone,
}: {
  day: string;
  start: number;
  today: string;
  courses: AgendaCourse[];
  students: AgendaStudent[];
  onDone: (day: string) => void;
}) {
  const id = useId();
  const [course, setCourse] = useState(courses[0]?.id ?? "");
  const [who, setWho] = useState("");
  const [mins, setMins] = useState(60);
  const [date, setDate] = useState(day);
  const [time, setTime] = useState(hhmm(start));
  const [state, run, pending] = useActionState(
    async (prev: PanelState, fd: FormData) => {
      const r = await saveSession(prev, fd);
      if (r?.ok) {
        toast.success(r.message ?? "Clase programada.");
        onDone(String(fd.get("startsAt")).slice(0, 10));
      }
      return r;
    },
    null,
  );
  const list = students.filter((s) => s.courseId === course);
  const [h, m] = time.split(":").map(Number);
  const end =
    Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m + mins : null;

  return (
    <form
      action={run}
      className="grid gap-4"
      aria-describedby={state && !state.ok ? `${id}-err` : undefined}
    >
      <input type="hidden" name="courseId" value={course} />
      <input type="hidden" name="startsAt" value={`${date}T${time}`} />
      <input type="hidden" name="duration" value={mins} />
      <div className="pr-10">
        <p className="text-xs font-bold tracking-[0.1em] text-muted uppercase">
          Nueva clase
        </p>
        <h3 className="display mt-2 text-[1.9rem] leading-[0.95] first-letter:uppercase">
          {date ? longDay(date) : "Elige la fecha"}
        </h3>
      </div>
      {courses.length > 1 && (
        <div className="grid gap-1.5">
          <span className={lbl}>Curso</span>
          <div className="flex flex-wrap gap-2">
            {courses.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={course === x.id}
                onClick={() => {
                  setCourse(x.id);
                  setWho("");
                }}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-left text-sm font-bold transition-colors ${course === x.id ? "border-paper bg-paper text-ink" : "border-line-strong hover:border-paper"}`}
              >
                <span
                  className={`size-2 shrink-0 rounded-full ${TONE[x.tone].bar}`}
                  aria-hidden="true"
                />
                {x.title}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-1">
        <label htmlFor={`${id}-who`} className={lbl}>
          ¿Para quién?
        </label>
        <select
          id={`${id}-who`}
          name="studentId"
          value={who}
          onChange={(e) => setWho(e.target.value)}
          className={input}
        >
          <option value="">Todo el grupo ({list.length})</option>
          {list.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · clase individual
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <label htmlFor={`${id}-title`} className={lbl}>
          Tema de la clase
        </label>
        <input
          id={`${id}-title`}
          name="title"
          required
          minLength={3}
          maxLength={160}
          placeholder="Ej.: Respiración y apoyo"
          className={input}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1">
          <label htmlFor={`${id}-day`} className={lbl}>
            Fecha
          </label>
          <input
            id={`${id}-day`}
            type="date"
            min={today}
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={input}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${id}-time`} className={lbl}>
            Hora (Colombia)
          </label>
          <input
            id={`${id}-time`}
            type="time"
            step={900}
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={input}
          />
        </div>
      </div>
      <div className="grid gap-1.5">
        <span className={lbl}>Duración (minutos)</span>
        <div className="grid grid-cols-5 gap-1 rounded-xl border border-line-strong p-1">
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={mins === d}
              onClick={() => setMins(d)}
              className={`rounded-lg py-1.5 text-sm font-bold tabular-nums transition-colors ${mins === d ? "bg-paper text-ink" : "text-muted hover:text-paper"}`}
            >
              {d}
            </button>
          ))}
        </div>
        {end !== null && (
          <p className="text-xs text-muted-2">
            Termina a las {hourLabel(end % (24 * 60))} · {duration(mins)}
          </p>
        )}
      </div>
      <div className="grid gap-1">
        <label htmlFor={`${id}-link`} className={lbl}>
          Enlace externo (opcional)
        </label>
        <input
          id={`${id}-link`}
          name="meetingUrl"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={500}
          aria-describedby={`${id}-link-hint`}
          className={input}
        />
        <p id={`${id}-link-hint`} className="text-xs text-muted-2">
          Déjalo vacío y la clase será en el aula virtual de ADN Music. Pon un
          enlace solo si vas a usar Meet o Zoom.
        </p>
      </div>
      <details className="group rounded-xl border border-line px-3 py-2.5">
        <summary className="cursor-pointer text-sm font-bold text-muted group-open:text-paper">
          Más detalles (lugar y notas)
        </summary>
        <div className="mt-3 grid gap-3">
          <div className="grid gap-1">
            <label htmlFor={`${id}-loc`} className={lbl}>
              Lugar (si es presencial)
            </label>
            <input
              id={`${id}-loc`}
              name="location"
              maxLength={200}
              className={input}
            />
          </div>
          <div className="grid gap-1">
            <label htmlFor={`${id}-desc`} className={lbl}>
              Notas para los estudiantes
            </label>
            <textarea
              id={`${id}-desc`}
              name="description"
              rows={3}
              maxLength={2000}
              className={input}
            />
          </div>
        </div>
      </details>
      {state && !state.ok && (
        <p id={`${id}-err`} role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        className="btn btn-primary"
        disabled={pending || !course}
        aria-busy={pending}
      >
        {pending ? "Programando…" : "Programar clase"}
      </button>
      <p className="text-xs text-muted-2">
        Tus estudiantes la ven en su panel y en su calendario, con el enlace
        para entrar.
      </p>
    </form>
  );
}

export function CourseFilters({
  courses,
  hidden,
  onToggle,
}: {
  courses: AgendaCourse[];
  hidden: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Mostrar cursos"
      className="flex flex-wrap gap-2"
    >
      {courses.map((c) => {
        const on = !hidden.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(c.id)}
            className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-left text-sm font-semibold transition-colors ${on ? "border-line-strong" : "border-line text-muted-2 line-through"}`}
          >
            <span
              className={`size-2.5 shrink-0 rounded-full ${on ? TONE[c.tone].bar : "bg-surface-3"}`}
              aria-hidden="true"
            />
            {c.title}
          </button>
        );
      })}
    </div>
  );
}
