import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeFor } from "@/lib/home";

export type Profile = {
  id: string;
  name: string;
  role: string;
  is_active: boolean;
  address: string | null;
  bio: string | null;
  specialty: string | null;
  phone: string | null;
  city: string | null;
  country: string | null;
  timezone: string | null;
  notification_email: boolean | null;
  notification_whatsapp: boolean | null;
  reminder_minutes: number | null;
  /** Solo maestros: si la academia le dio permiso para crear sus propios cursos. */
  can_create_courses: boolean;
};

const PROFILE_COLUMNS =
  "id,name,role,is_active,address,bio,specialty,phone,city,country,timezone,notification_email,notification_whatsapp,reminder_minutes,can_create_courses";

/**
 * Usuario con sesión y su perfil. Si no hay sesión, lo manda a iniciar sesión y vuelve a `back`.
 * `area` es el panel que pide la página: quien tenga otro rol va directo al suyo.
 */
export async function requireUser(back: string, area: "student" | "teacher" = "student") {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(`/login?next=${encodeURIComponent(back)}`);
  const { data: profile } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle<Profile>();
  if (!profile) redirect(`/login?next=${encodeURIComponent(back)}`);
  const home = homeFor(profile.role, profile.is_active);
  const mine = area === "teacher" ? "/docente" : "/panel";
  if (home !== mine) redirect(home);
  return { supabase, userId, profile, email: (data?.claims?.email as string | undefined) ?? "" };
}

export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }).format(new Date(iso));

export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" }).format(new Date(iso));

export const money = (value: number | string | null | undefined, currency = "COP") =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: currency || "COP", maximumFractionDigits: currency === "COP" ? 0 : 2 }).format(Number(value ?? 0));
