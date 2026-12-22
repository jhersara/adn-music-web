import { joinHref } from "@/lib/classroom-link";
import { createClient } from "@/lib/supabase/server";

/**
 * Archivo .ics con las próximas clases del estudiante (o una sola con ?clase=<id>),
 * para abrirlo en Google Calendar, Apple Calendar o Outlook. Solo trae clases donde la persona participa (RLS).
 */
type Row = {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  meeting_url: string | null;
  location: string | null;
  course: { title: string } | null;
  teacher: { name: string } | null;
};

const COLUMNS =
  "id,title,description,starts_at,ends_at,meeting_url,location,course:courses!fk_class_sessions_course_id(title),teacher:profiles!fk_class_sessions_teacher_id(name)";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SITE = "https://adnmusicacademy.com";
/** Enlace para entrar: el externo del maestro o el aula virtual del sitio. */
const joinUrl = (s: { id: string; meeting_url: string | null }) => {
  const href = joinHref(s.id, s.meeting_url);
  return href.startsWith("/") ? `${SITE}${href}` : href;
};

const stamp = (iso: string) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
const text = (v: string) =>
  v
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
/** Las líneas de un .ics no deben pasar de 75 bytes; las siguientes empiezan con un espacio. */
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
    }
    cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub)
    return new Response("Inicia sesión para descargar tus clases.", {
      status: 401,
    });

  const one = new URL(request.url).searchParams.get("clase");
  let query = supabase
    .from("class_sessions")
    .select(COLUMNS)
    .eq("status", "scheduled")
    .order("starts_at")
    .limit(200);
  query =
    one && UUID.test(one)
      ? query.eq("id", one)
      : query.gte("ends_at", new Date().toISOString());
  const { data, error } = await query.returns<Row[]>();
  if (error)
    return new Response("No pudimos preparar tus clases. Intenta de nuevo.", {
      status: 500,
    });

  const now = stamp(new Date().toISOString());
  const events = (data ?? []).flatMap((s) => {
    const about = [
      s.course?.title,
      s.teacher?.name && `Con ${s.teacher.name}`,
      `Entrar: ${joinUrl(s)}`,
      s.description,
      `Tu calendario: ${SITE}/panel/calendario`,
    ]
      .filter(Boolean)
      .join("\n");
    return [
      "BEGIN:VEVENT",
      `UID:${s.id}@adnmusic.com.co`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(s.starts_at)}`,
      `DTEND:${stamp(s.ends_at)}`,
      `SUMMARY:${text(`${s.title} · ADN Music`)}`,
      `DESCRIPTION:${text(about)}`,
      `URL:${text(joinUrl(s))}`,
      `LOCATION:${text(s.location ?? (s.meeting_url ? s.meeting_url : "Aula virtual de ADN Music"))}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT15M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${text(`${s.title} empieza en 15 minutos`)}`,
      "END:VALARM",
      "END:VEVENT",
    ];
  });

  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ADN Music//Calendario//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:ADN Music · Mis clases",
    ...events,
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n");

  return new Response(`${body}\r\n`, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${one ? "clase" : "mis-clases"}-adn-music.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
