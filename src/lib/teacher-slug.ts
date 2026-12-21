/**
 * Dirección pública de cada maestro: su nombre en minúsculas y con guiones ("/maestros/ana-gomez").
 * Si dos maestros activos se llaman igual, a los dos se les agregan los primeros caracteres de su id
 * para que la dirección nunca sea ambigua. Sin "server-only": lo usa también el proxy.
 */
const slugOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "") || "maestro";

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** id → dirección, para la lista de maestros activos. */
export function teacherSlugs(
  teachers: { id: string; name: string }[],
): Map<string, string> {
  const count = new Map<string, number>();
  for (const t of teachers)
    count.set(slugOf(t.name), (count.get(slugOf(t.name)) ?? 0) + 1);
  return new Map(
    teachers.map((t) => {
      const base = slugOf(t.name);
      return [
        t.id,
        (count.get(base) ?? 0) > 1 ? `${base}-${t.id.slice(0, 8)}` : base,
      ];
    }),
  );
}
