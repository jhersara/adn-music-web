import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeFor } from "@/lib/home";

export type AdminProfile = { id: string; name: string; avatar_url: string | null };

/**
 * Exige una cuenta administradora activa para ver una página del panel.
 * Sin sesión → login; con sesión pero sin rol admin → el panel de su propio rol.
 * La base de datos vuelve a comprobarlo en cada consulta (RLS y private.is_admin()).
 */
export const requireAdmin = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login?next=/admin");

  const { data: me } = await supabase
    .from("profiles")
    .select("id,name,avatar_url,role,is_active")
    .eq("id", userId)
    .maybeSingle();

  if (!me || me.role !== "admin" || !me.is_active) redirect(homeFor(me?.role, me?.is_active ?? false));
  return { supabase, me: me as AdminProfile & { role: string } };
});

/** Para Server Actions: igual que requireAdmin, pero devuelve null en vez de redirigir. */
export async function adminOrNull() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: me } = await supabase.from("profiles").select("role,is_active").eq("id", userId).maybeSingle();
  if (!me || me.role !== "admin" || !me.is_active) return null;
  return { supabase, userId };
}

/**
 * Para el contenido de un curso (módulos y lecciones): admin o maestro activo.
 * La base (RLS con private.is_course_manager) limita al maestro a los cursos que tiene asignados.
 */
export async function managerOrNull() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: me } = await supabase.from("profiles").select("role,is_active").eq("id", userId).maybeSingle();
  if (!me || !me.is_active || (me.role !== "admin" && me.role !== "teacher")) return null;
  return { supabase, userId };
}
