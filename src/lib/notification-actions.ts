"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const ids = z.array(z.uuid()).max(50);

/** Marca como leídos los avisos indicados (o todos, si no se indica ninguno). La base solo deja tocar los propios. */
export async function markNotificationsRead(list?: string[]) {
  const parsed = list ? ids.safeParse(list) : null;
  if (parsed && !parsed.success) return;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return;
  let q = supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (parsed?.success) q = q.in("id", parsed.data);
  await q;
  refresh();
}
