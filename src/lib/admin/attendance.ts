export const ATTENDANCE: Record<string, [string, "success" | "brand" | "danger" | "neutral"]> = {
  present: ["Presente", "success"],
  late: ["Tarde", "brand"],
  absent: ["Ausente", "danger"],
  excused: ["Excusa", "neutral"],
};

/** Lee los filtros de la URL y los deja listos para la función de la base. */
export async function attendanceFilters(searchParams: Promise<Record<string, string | string[] | undefined>>) {
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  return {
    from: day(s("desde")),
    to: day(s("hasta")),
    status: s("estado") in ATTENDANCE ? s("estado") : "",
    courseId: /^[0-9a-f-]{36}$/i.test(s("curso")) ? s("curso") : "",
    search: s("q").trim().slice(0, 120),
  };
}

