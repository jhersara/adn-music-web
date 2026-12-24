"use client";

import { useActionState, useId } from "react";
import Link from "next/link";
import {
  Award,
  Check,
  Circle,
  ListOrdered,
  Lock,
  LockKeyhole,
  LockOpen,
} from "lucide-react";
import { ActionForm } from "@/components/teacher/action-form";
import { useResultToast } from "@/components/toast";
import type { CourseAccess } from "@/lib/teacher";
import {
  approveCertificate,
  setCourseAccess,
  setModuleOpen,
} from "@/lib/teacher-actions";

type Student = CourseAccess["students"][number];
type Module = CourseAccess["modules"][number];

const H2 = "display text-[clamp(1.6rem,3vw,2.1rem)]";
const STATUS: Record<string, string> = {
  paused: "En pausa",
  completed: "Terminó",
};
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

function ModePicker({
  courseId,
  teacherOpens,
}: {
  courseId: string;
  teacherOpens: boolean;
}) {
  const [state, run, pending] = useActionState(setCourseAccess, null);
  useResultToast(state?.at, state?.ok, state?.message);
  const options = [
    {
      mode: "order",
      on: !teacherOpens,
      icon: ListOrdered,
      title: "Se abren en orden",
      text: "Cada estudiante avanza a su ritmo: un módulo se abre cuando aprueba el anterior.",
    },
    {
      mode: "teacher",
      on: teacherOpens,
      icon: LockKeyhole,
      title: "Yo abro los módulos",
      text: "Además de aprobar el anterior, cada módulo espera a que tú lo abras a medida que dictas el curso.",
    },
  ];
  return (
    <form action={run} className="mt-5 grid gap-3 md:grid-cols-2">
      <input type="hidden" name="courseId" value={courseId} />
      {options.map((o) => (
        <button
          key={o.mode}
          name="mode"
          value={o.mode}
          aria-pressed={o.on}
          disabled={pending || o.on}
          className={`flex items-start gap-4 rounded-3xl border p-5 text-left transition-colors md:p-6 ${o.on ? "border-brand bg-brand-soft" : "border-line-strong hover:border-paper"} ${pending ? "opacity-60" : ""}`}
        >
          <o.icon
            size={22}
            aria-hidden="true"
            className={`mt-0.5 shrink-0 ${o.on ? "text-brand" : "text-muted"}`}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold">{o.title}</span>
            <span className="mt-1 block text-sm text-muted">{o.text}</span>
          </span>
          {o.on && (
            <Check
              size={20}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-brand"
            />
          )}
        </button>
      ))}
    </form>
  );
}

function ModuleRow({
  module: m,
  index,
  teacherOpens,
}: {
  module: Module;
  index: number;
  teacherOpens: boolean;
}) {
  const closed = teacherOpens && !m.openForAll;
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line py-5">
      <span
        className={`display w-10 shrink-0 text-[1.9rem] tabular-nums ${closed ? "text-muted-2" : "text-brand"}`}
      >
        {index + 1}
      </span>
      <span className="min-w-[12rem] flex-1">
        <span
          className={`block text-lg font-bold break-words ${closed ? "text-muted" : ""}`}
        >
          {m.title}
        </span>
        <span className="block text-sm text-muted">
          {plural(m.lessons, "lección", "lecciones")}
          {m.quiz ? " y cuestionario" : ""}
        </span>
        {m.emptyLessons > 0 && (
          <span className="mt-1 block text-sm text-danger">
            {m.emptyLessons === 1
              ? "1 lección no tiene material: nadie podrá completarla."
              : `${m.emptyLessons} lecciones no tienen material: nadie podrá completarlas.`}
          </span>
        )}
      </span>
      {teacherOpens && (
        <span className="flex items-center gap-4">
          <span
            className={`inline-flex items-center gap-2 text-sm font-bold ${closed ? "text-muted" : "text-success"}`}
          >
            {closed ? (
              <Lock size={16} aria-hidden="true" />
            ) : (
              <LockOpen size={16} aria-hidden="true" />
            )}
            {closed ? "Cerrado" : "Abierto"}
          </span>
          <ActionForm
            action={setModuleOpen}
            submit={closed ? "Abrir módulo" : "Cerrar"}
            pendingLabel={closed ? "Abriendo…" : "Cerrando…"}
            buttonClass={`btn btn-sm ${closed ? "btn-primary" : "btn-ghost"}`}
            confirm={
              closed
                ? undefined
                : `¿Cerrar «${m.title}»? Quienes ya completaron lecciones aquí las podrán seguir viendo; las demás quedarán con candado.`
            }
          >
            <input type="hidden" name="moduleId" value={m.id} />
            <input type="hidden" name="open" value={closed ? "1" : "0"} />
          </ActionForm>
        </span>
      )}
    </li>
  );
}

function StudentRow({
  student: s,
  modules,
  certificateBase,
}: {
  student: Student;
  modules: Module[];
  certificateBase?: string;
}) {
  const noteId = useId();
  const pct = s.lessonsTotal
    ? Math.round((s.lessonsDone / s.lessonsTotal) * 100)
    : 0;
  const locked = s.status === "active" ? s.modules.find((m) => !m.open) : null;
  const lockedTitle = modules.find((m) => m.id === locked?.id)?.title;
  const own = s.modules.filter((m) => m.own && !m.passed);
  return (
    <li
      id={`e-${s.enrollmentId}`}
      className={`scroll-mt-24 rounded-3xl border bg-ink-soft p-5 md:p-6 ${s.ready ? "border-brand" : "border-line"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-lg font-bold break-words">{s.name}</p>
          <p className="text-sm text-muted">
            {STATUS[s.status] ? `${STATUS[s.status]}. ` : ""}
            {s.lessonsTotal
              ? `${s.lessonsDone} de ${plural(s.lessonsTotal, "lección", "lecciones")}`
              : "El curso todavía no tiene lecciones"}
            {s.classesAttended > 0 &&
              `, asistió a ${plural(s.classesAttended, "clase", "clases")}`}
          </p>
          <div
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Avance de ${s.name}`}
            className="mt-3 h-1.5 max-w-xs overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        {s.certificateId ? (
          certificateBase ? (
            <Link
              href={`${certificateBase}/${s.certificateId}`}
              className="btn btn-ghost btn-sm"
            >
              <Award size={16} aria-hidden="true" /> Ver certificado
            </Link>
          ) : (
            <p className="inline-flex items-center gap-2 text-sm font-bold text-success">
              <Award size={18} aria-hidden="true" /> Certificado aprobado
            </p>
          )
        ) : s.ready ? (
          <ActionForm
            action={approveCertificate}
            submit="Aprobar certificado"
            pendingLabel="Aprobando…"
            buttonClass="btn btn-primary"
            confirm={`¿Aprobar el certificado de ${s.name}? El curso quedará terminado y le llegará el aviso.`}
          >
            <input type="hidden" name="enrollmentId" value={s.enrollmentId} />
          </ActionForm>
        ) : null}
      </div>

      {s.ready && (
        <p className="mt-4 text-sm">
          Completó las lecciones y aprobó lo demás. Revisa su trabajo antes de
          aprobar.
        </p>
      )}
      {s.missing.length > 0 && s.status !== "completed" && (
        <ul className="mt-4 grid gap-1.5 text-sm text-muted">
          {s.missing.map((m) => (
            <li key={m} className="flex items-start gap-2.5">
              <Circle
                size={13}
                aria-hidden="true"
                className="mt-1 shrink-0 text-muted-2"
              />
              {m}
            </li>
          ))}
        </ul>
      )}

      {(locked || own.length > 0) && (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          {locked && (
            <ActionForm
              action={setModuleOpen}
              submit={`Abrirle ya «${lockedTitle}»`}
              pendingLabel="Abriendo…"
              buttonClass="btn btn-ghost btn-sm max-w-full whitespace-normal py-2"
              confirm={`¿Abrir «${lockedTitle}» solo para ${s.name}, aunque no haya aprobado lo anterior?`}
            >
              <input type="hidden" name="moduleId" value={locked.id} />
              <input type="hidden" name="open" value="1" />
              <input type="hidden" name="enrollmentId" value={s.enrollmentId} />
            </ActionForm>
          )}
          {own.map((m) => (
            <ActionForm
              key={m.id}
              action={setModuleOpen}
              submit={`Quitar permiso de «${modules.find((x) => x.id === m.id)?.title}»`}
              buttonClass="py-2 text-left text-sm font-semibold text-muted hover:text-paper"
            >
              <input type="hidden" name="moduleId" value={m.id} />
              <input type="hidden" name="open" value="0" />
              <input type="hidden" name="enrollmentId" value={s.enrollmentId} />
            </ActionForm>
          ))}
        </div>
      )}

      {s.status === "active" && s.missing.length > 0 && !s.certificateId && (
        <details className="mt-4 border-t border-line pt-4">
          <summary className="cursor-pointer text-sm font-bold text-muted hover:text-paper">
            Aprobar el certificado aunque falte algo
          </summary>
          <ActionForm
            action={approveCertificate}
            submit="Aprobar certificado"
            pendingLabel="Aprobando…"
            className="mt-4 grid max-w-xl gap-3"
            buttonClass="btn btn-ghost btn-sm"
            confirm={`¿Aprobar el certificado de ${s.name} aunque le falte algo? Tu explicación quedará guardada.`}
          >
            <input type="hidden" name="enrollmentId" value={s.enrollmentId} />
            <label htmlFor={noteId} className="text-sm text-muted">
              Escribe por qué. Por ejemplo: «Lo evalué en persona».
            </label>
            <textarea
              id={noteId}
              name="note"
              rows={2}
              required
              minLength={10}
              maxLength={1000}
              className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-sm focus:border-paper focus:outline-none"
            />
          </ActionForm>
        </details>
      )}
    </li>
  );
}

/** El maestro decide cómo se abren los módulos, los abre mientras dicta el curso y aprueba los certificados. */
export function CourseAccessView({
  courseId,
  title,
  access,
  certificateBase,
}: {
  courseId: string;
  title?: string;
  access: CourseAccess | null;
  certificateBase?: string;
}) {
  if (!access)
    return (
      <p role="alert" className="rounded-3xl border border-line-strong p-8">
        No pudimos cargar el avance de este curso. Recarga la página en un
        momento.
      </p>
    );
  const { modules, students, teacherOpens } = access;
  const ready = students.filter((s) => s.ready).length;
  const nothingOpen =
    teacherOpens && modules.length > 0 && !modules.some((m) => m.openForAll);
  return (
    <div className="grid gap-14">
      <section aria-labelledby="t-modo">
        {title && <p className="mb-2 text-muted">{title}</p>}
        <h2 id="t-modo" className={H2}>
          Cómo se abre el curso
        </h2>
        <ModePicker courseId={courseId} teacherOpens={teacherOpens} />
        {nothingOpen && (
          <p
            role="note"
            className="mt-5 rounded-2xl border border-brand/60 px-5 py-4 text-sm"
          >
            Todo está cerrado. Abre el primer módulo para que tus estudiantes
            puedan empezar.
          </p>
        )}
        {modules.length ? (
          <ol className="mt-6 border-t border-line">
            {modules.map((m, i) => (
              <ModuleRow
                key={m.id}
                module={m}
                index={i}
                teacherOpens={teacherOpens}
              />
            ))}
          </ol>
        ) : (
          <p className="mt-6 rounded-3xl border border-dashed border-line-strong p-6 text-sm text-muted">
            Este curso todavía no tiene lecciones publicadas.
          </p>
        )}
      </section>

      <section aria-labelledby="t-estudiantes">
        <h2 id="t-estudiantes" className={H2}>
          Estudiantes
        </h2>
        <p className="mt-2 text-muted">
          {ready
            ? `${plural(ready, "certificado espera", "certificados esperan")} tu aprobación.`
            : "Cuando alguien complete el curso, aquí aprobarás su certificado."}
        </p>
        {students.length ? (
          <ul className="mt-6 grid gap-3">
            {students.map((s) => (
              <StudentRow
                key={s.enrollmentId}
                student={s}
                modules={modules}
                certificateBase={certificateBase}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-3xl border border-dashed border-line-strong p-6 text-sm text-muted">
            Todavía no hay estudiantes inscritos en este curso.
          </p>
        )}
      </section>
    </div>
  );
}
