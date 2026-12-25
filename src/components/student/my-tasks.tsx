"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Paperclip } from "lucide-react";
import { SubmissionForm } from "@/components/panel/submission-form";

export type MyTask = {
  id: string;
  title: string;
  course: string;
  teacher: string | null;
  type: string;
  /** "Nota de voz", "Video"… */
  label: string;
  /** Instrucciones del maestro. */
  text: string | null;
  state: "repeat" | "overdue" | "pending" | "sent" | "approved";
  /** Le toca al estudiante hacer algo. */
  todo: boolean;
  /** La base todavía recibe una entrega (nueva o cambiada). */
  canSend: boolean;
  /** La fecha o el resultado, en una frase corta. */
  when: string;
  grade: string | null;
  /** "3 de 5" */
  pass: string;
  /** La fecha límite ya pasó. */
  past: boolean;
  feedback: string | null;
  sent: {
    at: string;
    late: boolean;
    text: string | null;
    hasFile: boolean;
    fileUrl: string | null;
    mime: string | null;
  } | null;
};

const LEAVE =
  "Tienes algo sin entregar en esta tarea y se va a perder. ¿Abrir la otra de todas formas?";

function Reel({ cx, tape, spin }: { cx: number; tape: number; spin: boolean }) {
  return (
    <>
      <circle cx={cx} cy="107" r={tape} fill="#3a322b" style={{ transition: "r .9s var(--ease-out-expo)" }} />
      <g className={spin ? "motion-safe:animate-[spin_2.4s_linear_infinite] [transform-box:fill-box] [transform-origin:center]" : ""}>
        <circle cx={cx} cy="107" r="14" fill="#f7f4ee" />
        <circle cx={cx} cy="107" r="9" fill="#070707" />
        {[0, 60, 120].map((a) => (
          <rect key={a} x={cx - 9.5} y="105.4" width="19" height="3.2" fill="#f7f4ee" transform={`rotate(${a} ${cx} 107)`} />
        ))}
        <circle cx={cx} cy="107" r="5.6" fill="#070707" />
      </g>
    </>
  );
}

/** Casete: naranja si te toca grabarlo, blanco si ya lo entregaste. La cinta pasa de un carrete al otro al entregar. */
function Cassette({ task: t, where, spin = false }: { task: MyTask; where: string; spin?: boolean }) {
  const clip = `cinta-${where}-${t.id}`;
  return (
    <span className="@container relative block aspect-[1.6] w-full">
      <svg aria-hidden="true" viewBox="0 0 320 200" className="absolute inset-0 size-full">
        <defs>
          <clipPath id={clip}>
            <rect x="66" y="84" width="188" height="46" rx="8" />
          </clipPath>
        </defs>
        <rect x="1" y="1" width="318" height="198" rx="13" fill="#262422" stroke="#4a4743" strokeWidth="1.5" />
        {[[11, 11], [309, 11], [11, 189], [309, 189]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" fill="#0d0d0d" stroke="#57534e" />
        ))}
        <rect x="19" y="15" width="282" height="129" rx="8" fill={t.todo ? "#ff5a00" : "#f7f4ee"} />
        <path d="M31 72H289" stroke="#170800" strokeOpacity="0.45" strokeWidth="1.2" />
        <rect x="66" y="84" width="188" height="46" rx="8" fill="#0d0d0d" />
        <g clipPath={`url(#${clip})`}>
          <Reel cx={102} tape={t.todo ? 45 : 19} spin={spin} />
          <Reel cx={218} tape={t.todo ? 19 : 45} spin={spin} />
        </g>
        <path d="M72 199 81 160H239L248 199Z" fill="#1a1918" stroke="#4a4743" strokeWidth="1.5" />
        {[[102, 183, 5], [130, 186, 3.6], [190, 186, 3.6], [218, 183, 5]].map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#070707" />
        ))}
      </svg>
      <span className="absolute inset-x-[9.5%] top-[9%] flex h-[26%] items-center gap-[4cqw] text-on-brand">
        <span className="line-clamp-2 min-w-0 flex-1 text-[7.4cqw] leading-[1.04] font-extrabold tracking-[-0.02em] break-words">{t.title}</span>
        {t.grade && <span className="display shrink-0 text-[13cqw] tabular-nums">{t.grade}</span>}
      </span>
    </span>
  );
}

function Shelf({ list, selected, onPick, label }: { list: MyTask[]; selected: string; onPick: (id: string) => void; label: string }) {
  const row = useRef<HTMLUListElement>(null);
  // En celular la fila se desliza: el casete abierto queda a la vista.
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !on) return;
    const a = el.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    if (b.left < a.left || b.right > a.right) el.scrollLeft += b.left - a.left - 16;
  }, [selected]);
  return (
    <ul
      ref={row}
      aria-label={label}
      className="-mx-4 mt-6 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pt-2 pb-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-x-5 md:gap-y-8 md:overflow-visible md:px-1 xl:grid-cols-5"
    >
      {list.map((t) => {
        const on = t.id === selected;
        return (
          <li key={t.id} className="w-48 shrink-0 snap-start md:w-auto">
            <button type="button" aria-pressed={on} onClick={() => onPick(t.id)} className="group block w-full rounded-xl text-left">
              <span className={`block rounded-xl transition-[transform,box-shadow] duration-300 ease-out-expo group-hover:-translate-y-1 ${on ? "shadow-[0_0_0_3px_var(--color-ink),0_0_0_6px_var(--color-paper)]" : ""}`}>
                <Cassette task={t} where="fila" />
              </span>
              <span className="mt-3.5 block leading-tight font-bold">{t.when}</span>
              <span className="mt-1 line-clamp-2 text-sm break-words text-muted">{t.course}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Lo que entregó: cuándo, su texto y su archivo. */
function Sent({ task: t }: { task: MyTask }) {
  const s = t.sent!;
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted">
        La entregaste el {s.at}
        {s.late && ", después de la fecha límite"}
      </p>
      {s.text && <p className="max-h-56 overflow-y-auto rounded-xl bg-surface-2 p-4 break-words whitespace-pre-line">{s.text}</p>}
      {s.fileUrl ? (
        <>
          {s.mime?.startsWith("audio/") && <audio src={s.fileUrl} controls preload="metadata" aria-label="Tu audio" className="w-full" />}
          {s.mime?.startsWith("video/") && <video src={s.fileUrl} controls preload="metadata" playsInline aria-label="Tu video" className="max-h-96 w-full rounded-xl bg-ink" />}
          <a href={s.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-semibold underline-offset-4 hover:underline">
            <Paperclip size={15} aria-hidden="true" /> Ver mi archivo
          </a>
        </>
      ) : (
        s.hasFile && <p className="text-sm text-muted">Tu archivo está guardado, pero no pudimos abrirlo. Recarga la página en un momento.</p>
      )}
    </div>
  );
}

/** Lo que cambia al abrir otra tarea: se monta de nuevo con cada una. */
function Open({ task: t, userId, onDirty, justSent, onSent }: { task: MyTask; userId: string; onDirty: (d: boolean) => void; justSent: boolean; onSent: () => void }) {
  const [recording, setRecording] = useState(false);
  const [editing, setEditing] = useState(false);
  const result = useRef<HTMLParagraphElement>(null);
  const waiting = t.state === "sent";
  // El formulario se va al entregar: el foco pasa a la confirmación.
  useEffect(() => {
    if (justSent && waiting) result.current?.focus({ preventScroll: true });
  }, [justSent, waiting]);

  const form = (
    <SubmissionForm
      assignmentId={t.id}
      userId={userId}
      type={t.type}
      defaultText={t.sent?.text ?? ""}
      hasFile={Boolean(t.sent?.hasFile)}
      submitLabel={waiting ? "Guardar el cambio" : t.state === "repeat" ? "Entregar de nuevo" : "Entregar tarea"}
      recording={recording}
      onRecording={setRecording}
      onDirty={onDirty}
      onSent={() => {
        setEditing(false);
        onSent();
      }}
      recordingArt={
        <span className="block w-32 shrink-0 xl:hidden">
          <Cassette task={t} where="grabando" spin />
        </span>
      }
    />
  );
  const lateNote = t.past && t.canSend && (
    <p className="mb-5 text-sm text-muted">La fecha ya pasó: tu maestro la verá como entregada tarde.</p>
  );

  return (
    <>
      <div className="min-w-0 xl:sticky xl:top-8 xl:self-start">
        <div className="max-w-xl motion-safe:animate-[rise_.5s_var(--ease-out-expo)_both]">
          <Cassette task={t} where="abierto" spin={recording} />
        </div>
        {t.feedback && (
          <p className="mt-7 max-w-xl text-xl leading-snug font-bold break-words whitespace-pre-line">
            {t.feedback} <span className="block pt-2 text-base font-normal text-muted">{t.teacher ?? "Tu maestro"}</span>
          </p>
        )}
      </div>
      <div className="min-w-0">
        <h2 className="display text-[clamp(1.8rem,3.4vw,2.6rem)] break-words">
          <span className="sr-only">{t.title}. </span>
          {t.when}
        </h2>
        {/* En el casete caben dos renglones: un título largo se lee completo aquí. */}
        {t.title.length > 34 && <p aria-hidden="true" className="mt-4 text-lg leading-snug font-bold break-words">{t.title}</p>}
        <p className="mt-3 break-words text-muted">
          {t.label} para {t.teacher ?? "tu maestro"}, {t.course}.{t.todo && <> Se aprueba con {t.pass}.</>}
        </p>
        <div className="mt-6 grid max-w-[60ch] gap-3 leading-relaxed break-words">
          {t.text ? (
            t.text.split(/\n{2,}/).map((p, i) => (
              <p key={i} className="whitespace-pre-line">{p}</p>
            ))
          ) : (
            <p className="text-muted">Tu maestro no dejó instrucciones escritas. Si tienes dudas, pregúntale en clase.</p>
          )}
        </div>

        <div className="mt-8 border-t border-line pt-6">
          {t.todo ? (
            <>
              {lateNote}
              {form}
              {t.sent && (
                <details className="mt-8 border-t border-line pt-2">
                  <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">Lo que entregaste antes</summary>
                  <div className="pt-3">
                    <Sent task={t} />
                  </div>
                </details>
              )}
            </>
          ) : (
            <>
              <p ref={result} tabIndex={-1} className="mb-5 flex items-start gap-3 font-semibold focus:outline-none">
                {t.state !== "repeat" && <Check size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-success" />}
                {t.state === "approved"
                  ? "Esta ya la aprobaste."
                  : waiting
                    ? "Ya la entregaste. Aquí verás la nota y lo que te diga tu maestro."
                    : "Esta tarea ya no recibe entregas."}
              </p>
              <Sent task={t} />
              {waiting &&
                t.canSend &&
                (editing ? (
                  <div className="mt-6 border-t border-line pt-6">
                    {lateNote}
                    {form}
                  </div>
                ) : (
                  <button type="button" onClick={() => setEditing(true)} className="btn btn-ghost mt-6">
                    Cambiar mi entrega
                  </button>
                ))}
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** Mis tareas: los cursos son discos para escuchar; las tareas, casetes que graba el estudiante. */
export function MyTasksView({ tasks, userId, later, missing }: { tasks: MyTask[]; userId: string; later: string | null; missing: string | null }) {
  // La tarea abierta vive en la dirección: así la abren el resumen, el calendario y el aula.
  const wanted = useSearchParams().get("tarea");
  // La primera se fija al entrar, para que al entregarla no se abra otra encima.
  const [first] = useState(tasks[0].id);
  const [justSent, setJustSent] = useState<string | null>(null);
  const dirty = useRef(false);
  const section = useRef<HTMLElement>(null);
  const found = tasks.find((t) => t.id === wanted);
  const t = found ?? tasks.find((x) => x.id === first) ?? tasks[0];
  const todo = tasks.filter((x) => x.todo);
  const done = tasks.filter((x) => !x.todo);

  const show = () => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.6) el.scrollIntoView({ block: "start" });
  };
  // Si llega desde un enlace a una tarea que quedó abajo, la página baja hasta ella.
  const arrived = useRef(Boolean(found));
  useEffect(() => {
    if (arrived.current) show();
  }, []);

  const setDirty = useCallback((d: boolean) => {
    dirty.current = d;
  }, []);
  const pick = (id: string) => {
    if (id !== t.id) {
      if (dirty.current && !window.confirm(LEAVE)) return;
      dirty.current = false;
      setJustSent(null);
      window.history.replaceState(null, "", `?tarea=${id}`);
    }
    show();
  };

  return (
    <>
      <p className="mt-3 text-lg text-muted">
        {todo.length ? (
          <>
            Te {todo.length === 1 ? "falta" : "faltan"} <strong className="text-paper">{todo.length} por entregar</strong>.
          </>
        ) : (
          "Estás al día: no tienes tareas por entregar."
        )}
      </p>
      {missing && wanted && !found && (
        <p role="status" className="mt-4 font-semibold">{missing}</p>
      )}
      {todo.length > 0 && <Shelf label="Por entregar" list={todo} selected={t.id} onPick={pick} />}

      <section
        ref={section}
        aria-label={t.title}
        className="mt-8 grid scroll-mt-6 grid-cols-1 gap-x-12 gap-y-8 rounded-[32px] bg-surface p-5 md:p-10 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]"
      >
        <Open key={t.id} task={t} userId={userId} onDirty={setDirty} justSent={justSent === t.id} onSent={() => setJustSent(t.id)} />
      </section>

      {done.length > 0 && (
        <section aria-labelledby="t-ya" className="mt-14">
          <h2 id="t-ya" className="display text-[clamp(1.8rem,4vw,2.6rem)]">Ya entregadas</h2>
          <Shelf label="Ya entregadas" list={done} selected={t.id} onPick={pick} />
        </section>
      )}
      {later && <p className="mt-8 text-sm text-muted">{later}</p>}
    </>
  );
}
