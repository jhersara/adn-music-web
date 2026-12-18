import "server-only";
import { createClient } from "@/lib/supabase/server";

export type AppNotification = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

/** Los últimos avisos de la persona con sesión (la base solo devuelve los suyos). */
export async function myNotifications() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;
  const { data, error } = await supabase
    .from("user_notifications")
    .select("id,kind,title,body,link,read_at,created_at")
    .order("created_at", { ascending: false })
    .limit(20)
    .returns<AppNotification[]>();
  if (error) return [];
  return data ?? [];
}
