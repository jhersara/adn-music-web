import { NextResponse, type NextRequest } from "next/server";
import { adminOrNull } from "@/lib/admin/guard";
import { answerText, loadResponses } from "@/lib/admin/form-responses";

/** Escapa una celda CSV y neutraliza fórmulas (=, +, -, @) para que Excel no las ejecute. */
function cell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(_: NextRequest, ctx: RouteContext<"/admin/formularios/[id]/csv">) {
  const { id } = await ctx.params;
  const admin = await adminOrNull();
  if (!admin) return new NextResponse("No autorizado.", { status: 401 });
  const { data: form } = await admin.supabase.from("forms").select("title").eq("id", id).maybeSingle();
  if (!form) return new NextResponse("No encontrado.", { status: 404 });

  const { questions, responses } = await loadResponses(admin.supabase, id);
  const lines = [
    ["Persona", "Fecha", ...questions.map((q) => q.label)].map(cell).join(","),
    ...responses.map((r) => [r.name, r.submitted_at, ...questions.map((q) => answerText(r.answers[q.id]))].map(cell).join(",")),
  ];
  const name = form.title.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "formulario";
  return new NextResponse(`﻿${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-respuestas.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
