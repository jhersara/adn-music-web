/** Panel de inicio de cada rol. Una cuenta desactivada queda en el panel de estudiante (sin acceso a nada privilegiado). */
export function homeFor(role: string | null | undefined, isActive = true) {
  if (!isActive) return "/panel";
  if (role === "admin") return "/admin";
  if (role === "teacher") return "/docente";
  return "/panel";
}
