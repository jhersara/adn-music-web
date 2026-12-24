import "server-only";
import type { MyCourse, MyModule, MyRow } from "@/components/student/my-courses";
import {
  LESSON_LABEL,
  lockReason,
  quizCount,
  sortCurriculum,
  type Curriculum,
} from "@/lib/student";

/**
 * Lecciones y cuestionarios de un curso, listos para «Mis cursos».
 * Aquí solo pasan títulos y estados: el material de cada lección no viaja a esta página.
 */
export function courseTracks(
  cur: Curriculum,
  finished: boolean,
): { modules: MyModule[]; next: MyCourse["next"] } {
  const base = `/panel/cursos/${cur.course.id}`;
  const doneIds = new Set(
    (cur.progress ?? [])
      .filter((p) => p.status === "completed")
      .map((p) => p.lesson_id),
  );
  const list = sortCurriculum(cur.modules ?? [])
    .filter((m) => m.lessons.length || quizCount(m))
    .map((m) => ({
      ...m,
      lessons: m.lessons.map((l) => ({ ...l, done: doneIds.has(l.id) })),
    }));

  let n = 0;
  let nextLesson: MyRow | null = null;
  let nextQuiz: MyRow | null = null;
  const modules = list.map((m, mi): MyModule => {
    const rows = m.lessons.map((l): MyRow => {
      const row: MyRow = {
        id: l.id,
        n: ++n,
        title: l.title,
        type: l.content_type,
        label: LESSON_LABEL[l.content_type] ?? "Lección",
        extra: l.duration_minutes ? `${l.duration_minutes} min` : null,
        state: l.done ? "done" : l.open === false ? "locked" : "open",
        href: l.open === false ? null : `${base}?leccion=${l.id}`,
      };
      if (row.state === "open") nextLesson ??= row;
      return row;
    });
    if (m.quiz && quizCount(m)) {
      const attempts = m.quiz.attempts ?? [];
      const passed = attempts.some((a) => a.passed);
      const open = m.quiz.open !== false;
      const best = Math.max(...attempts.map((a) => a.score));
      const row: MyRow = {
        id: m.quiz.id,
        n: null,
        title: "Cuestionario",
        type: "quiz",
        label: "Cuestionario",
        extra: attempts.length ? `${best} %` : null,
        state: passed ? "done" : open ? "open" : "locked",
        href: open ? `${base}?examen=${m.id}` : null,
      };
      if (
        row.state === "open" &&
        (!m.quiz.max_attempts || attempts.length < m.quiz.max_attempts)
      )
        nextQuiz ??= row;
      rows.push(row);
    }
    return {
      id: m.id,
      title: m.title,
      lock: m.open === false ? lockReason(list, mi) : null,
      rows,
    };
  });

  const next = (finished ? null : (nextLesson ?? nextQuiz)) as MyRow | null;
  if (next) next.state = "next";
  return {
    modules,
    next: next?.href ? { n: next.n, href: next.href } : null,
  };
}
