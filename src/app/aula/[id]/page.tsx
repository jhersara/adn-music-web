import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Classroom } from "@/components/classroom/classroom";
import { OpensIn } from "@/components/classroom/opens-in";
import {
  classroomWindow,
  loadClassroom,
  type ClassroomInfo,
} from "@/lib/classroom";
import { livekitReady } from "@/lib/livekit";
import { dateTime } from "@/lib/panel";

export const metadata: Metadata = {
  title: "Aula virtual",
  robots: { index: false },
};

const nowMs = () => Date.now();

const backFor = (info: ClassroomInfo | null) =>
  !info
    ? "/panel"
    : info.me.role === "admin"
      ? "/admin"
      : info.isTeacher
        ? "/docente/calendario"
        : "/panel/calendario";

function Notice({
  title,
  children,
  back,
  action,
}: {
  title: string;
  children: React.ReactNode;
  back: string;
  action?: React.ReactNode;
}) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-6 px-5 py-12">
      <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
        Aula virtual
      </p>
      <h1 className="text-[clamp(1.75rem,5vw,2.5rem)] leading-[1.05] font-black tracking-[-0.03em]">
        {title}
      </h1>
      <div className="grid gap-2 text-muted">{children}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        {action}
        <Link href={back} className="btn btn-ghost h-12 w-full">
          Ir a mi calendario
        </Link>
      </div>
    </main>
  );
}

async function Room({ params }: { params: PageProps<"/aula/[id]">["params"] }) {
  const { id } = await params;
  const { info, reason } = await loadClassroom(id);
  if (reason === "auth")
    redirect(`/login?next=${encodeURIComponent(`/aula/${id}`)}`);
  const back = backFor(info);

  if (!info) {
    return (
      <Notice title="No encontramos esta clase" back={back}>
        <p>
          Puede que el enlace esté mal o que la clase no sea de uno de tus
          cursos.
        </p>
      </Notice>
    );
  }

  const when = `${dateTime(info.startsAt)}${info.courseTitle ? ` · ${info.courseTitle}` : ""}`;
  const { state, opensAt } = classroomWindow(info, nowMs());

  if (state === "cancelled") {
    return (
      <Notice title="Esta clase fue cancelada" back={back}>
        <p className="first-letter:uppercase">{when}</p>
      </Notice>
    );
  }
  if (state === "completed" || state === "late") {
    return (
      <Notice title="Esta clase ya terminó" back={back}>
        <p className="first-letter:uppercase">{when}</p>
        <p>Si tienes dudas sobre lo que vieron, escríbele a tu maestro.</p>
      </Notice>
    );
  }
  if (info.meetingUrl) {
    return (
      <Notice
        title={info.title}
        back={back}
        action={
          <a
            href={info.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary h-12 w-full"
          >
            Abrir la videollamada
          </a>
        }
      >
        <p className="first-letter:uppercase">{when}</p>
        <p>Esta clase es por un enlace externo que puso tu maestro.</p>
      </Notice>
    );
  }
  if (state === "early") {
    return (
      <Notice title={info.title} back={back}>
        <p className="first-letter:uppercase">{when}</p>
        <OpensIn at={opensAt} />
      </Notice>
    );
  }
  if (!livekitReady()) {
    return (
      <Notice title="El aula virtual todavía no está lista" back={back}>
        <p>
          La academia está terminando de configurar las aulas. Avísale a tu
          maestro o a la academia.
        </p>
      </Notice>
    );
  }

  const subtitle = [
    info.courseTitle,
    info.teacherName && !info.isTeacher ? `con ${info.teacherName}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Classroom
      sessionId={info.id}
      title={info.title}
      subtitle={subtitle || "Clase en vivo"}
      startsAt={info.startsAt}
      endsAt={info.endsAt}
      me={{ id: info.me.id, name: info.me.name }}
      teacherId={info.teacherId}
      isTeacher={info.isTeacher}
      backHref={back}
    />
  );
}

export default function ClassroomPage({ params }: PageProps<"/aula/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center text-muted">
          Abriendo el aula…
        </div>
      }
    >
      <Room params={params} />
    </Suspense>
  );
}
