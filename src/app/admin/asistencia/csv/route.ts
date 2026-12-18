import { NextResponse, type NextRequest } from "next/server";
import { adminOrNull } from "@/lib/admin/guard";
import { ATTENDANCE, attendanceFilters } from "@/lib/admin/attendance";

const cell = (value: unknown) => {
  const v = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const admin = await adminOrNull();
  if (!admin) return new NextResponse("No autorizado.", { status: 401 });
  const filters = await attendanceFilters(Promise.resolve(Object.fromEntries(request.nextUrl.searchParams)));
  const { data, error } = await admin.supabase.rpc("get_admin_attendance_history", { p_filters: filters });
  if (error) return new NextResponse(error.message, { status: 400 });
  const rows = ((data as { rows: Record<string, unknown>[] })?.rows ?? []) as Record<string, string | number>[];
  const lines = [
    ["Fecha", "Clase", "Curso", "Maestro", "Estudiante", "Correo", "Estado", "Minutos"].map(cell).join(","),
    ...rows.map((r) =>
      [r.date, r.sessionTitle, r.courseTitle, r.teacherName, r.studentName, r.studentEmail, ATTENDANCE[String(r.status)]?.[0] ?? r.status, Math.round(Number(r.totalMinutes))]
        .map(cell)
        .join(","),
    ),
  ];
  return new NextResponse(`﻿${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="asistencia.csv"',
      "Cache-Control": "no-store",
    },
  });
}
