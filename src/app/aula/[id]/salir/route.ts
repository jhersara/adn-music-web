import { leaveClassroom } from "@/lib/classroom-actions";

/**
 * Salida del aula al cerrar la pestaña (navigator.sendBeacon). Registra los minutos del estudiante;
 * si la petición no llega, la próxima entrada simplemente abre un nuevo tramo.
 */
export async function POST(
  _req: Request,
  ctx: RouteContext<"/aula/[id]/salir">,
) {
  const { id } = await ctx.params;
  await leaveClassroom(id);
  return new Response(null, { status: 204 });
}
