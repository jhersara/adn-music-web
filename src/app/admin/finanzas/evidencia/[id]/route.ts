import { NextResponse, type NextRequest } from "next/server";
import { adminOrNull } from "@/lib/admin/guard";
import { SITE_URL } from "@/lib/env";

/** Abre la evidencia de una clase con un enlace temporal (el archivo es privado). */
export async function GET(_: NextRequest, ctx: RouteContext<"/admin/finanzas/evidencia/[id]">) {
  const { id } = await ctx.params;
  const admin = await adminOrNull();
  if (!admin) return NextResponse.redirect(`${SITE_URL}/login?next=/admin/finanzas`);

  const { data: log } = await admin.supabase.from("teacher_class_logs").select("evidence_url").eq("id", id).maybeSingle();
  const path = log?.evidence_url;
  if (!path) return new NextResponse("Evidencia no encontrada.", { status: 404 });
  if (/^https:\/\//i.test(path)) return NextResponse.redirect(path);

  const key = path.replace(/^teacher-evidence\//, "");
  const { data, error } = await admin.supabase.storage.from("teacher-evidence").createSignedUrl(key, 300);
  if (error || !data) return new NextResponse("No se pudo abrir la evidencia.", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
