import Link from "next/link";
import { RowAction } from "@/components/admin/row-action";
import { Badge, Card, CardHeader, EmptyState, Stat, Table } from "@/components/admin/ui";
import { money, number } from "@/lib/admin/shared";
import { setGroupMinimum, setGroupOpen } from "@/lib/admin/subscription-actions";
import { MODALITY_NAME, type Subscription, longDay, todayInColombia } from "@/lib/subscriptions";

export type AdminSubscription = Subscription & {
  course_id: string;
  failed_attempts: number;
  student: { name: string } | null;
  course: { title: string } | null;
  method: { label: string } | null;
};
export type CourseGroup = { id: string; title: string; group_min_students: number; group_started_on: string | null };

const FILTERS = { "": "Todas", al_dia: "Al día", por_cobrar: "Por cobrar", fallido: "Con pago fallido", espera: "Esperando grupo", canceladas: "Canceladas" } as const;
type Filter = Exclude<keyof typeof FILTERS, "">;

/** En qué lista va cada suscripción. «Por cobrar»: el cobro es en 3 días o menos, o falta el primer pago. */
function bucket(s: AdminSubscription, limit: string): Filter {
  if (s.status === "cancelled" || (s.status === "active" && s.cancel_at_period_end)) return "canceladas";
  if (s.status === "past_due" || s.status === "paused") return "fallido";
  if (s.status === "waiting") return "espera";
  if (s.status === "pending" || (s.due_on && s.due_on <= limit)) return "por_cobrar";
  return "al_dia";
}

const LABEL: Record<Filter, { text: string; tone: "success" | "brand" | "danger" | "neutral" }> = {
  al_dia: { text: "Al día", tone: "success" },
  por_cobrar: { text: "Por cobrar", tone: "brand" },
  fallido: { text: "Pago fallido", tone: "danger" },
  espera: { text: "Esperando grupo", tone: "neutral" },
  canceladas: { text: "Cancelada", tone: "neutral" },
};

function when(s: AdminSubscription) {
  if (s.status === "cancelled") return "—";
  if (s.status === "waiting") return "Al abrir el grupo";
  if (s.status === "paused") return "En pausa: sin acceso";
  if (s.cancel_at_period_end) return `Acceso hasta el ${s.due_on ? longDay(s.due_on) : "—"}`;
  if (s.status === "past_due" && s.next_charge_on) return `Reintento ${longDay(s.next_charge_on)} (${s.failed_attempts} de 3 fallidos)`;
  if (s.next_charge_on) return longDay(s.next_charge_on);
  return s.due_on ? `${longDay(s.due_on)} (paga por su cuenta)` : "—";
}

/** Lista de suscripciones y apertura de grupos del administrador. */
export function SubscriptionsBoard({ data, groups, estado }: { data: AdminSubscription[]; groups: CourseGroup[]; estado: string }) {
  const filter = estado in FILTERS ? (estado as Filter | "") : "";
  const limit = new Date(Date.parse(todayInColombia()) + 3 * 86_400_000).toISOString().slice(0, 10);
  const all = data.map((s) => ({ ...s, bucket: bucket(s, limit) }));
  const count = (b: Filter) => all.filter((s) => s.bucket === b).length;
  const rows = filter ? all.filter((s) => s.bucket === filter) : all;
  const monthly = all.filter((s) => s.started_at && (s.bucket === "al_dia" || s.bucket === "por_cobrar")).reduce((t, s) => t + Number(s.amount), 0);
  const waiting = (courseId: string) => all.filter((s) => s.course_id === courseId && s.status === "waiting").length;

  return (
    <div className="grid gap-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Al día" value={number(count("al_dia"))} hint={`${money(monthly)} al mes entre todas las activas`} />
        <Stat label="Por cobrar" value={number(count("por_cobrar"))} hint="En los próximos 3 días o primer pago" />
        <Stat label="Con pago fallido" value={number(count("fallido"))} hint="En reintento o en pausa" />
        <Stat label="Esperando grupo" value={number(count("espera"))} hint="Cupo apartado, sin cobrar" />
      </div>

      <section aria-label="Lista de suscripciones">
        <nav aria-label="Filtrar por estado" className="mb-5 flex flex-wrap gap-1">
          {Object.entries(FILTERS).map(([value, label]) => (
            <Link
              key={value || "todas"}
              href={value ? `/admin/suscripciones?estado=${value}` : "/admin/suscripciones"}
              aria-current={filter === value ? "page" : undefined}
              className="rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-muted hover:text-paper aria-[current=page]:border-paper aria-[current=page]:text-paper"
            >
              {label}
            </Link>
          ))}
        </nav>
        {!rows.length ? (
          <EmptyState title={filter ? "No hay suscripciones en esta lista." : "Aún no hay suscripciones."}>
            Aparecen cuando un estudiante se inscribe a clases 1 a 1 o grupales. Los cobros y los reintentos se hacen solos.
          </EmptyState>
        ) : (
          <Table
            label="Suscripciones"
            head={
              <>
                <th scope="col">Estudiante</th>
                <th scope="col">Curso</th>
                <th scope="col" className="text-right">Valor al mes</th>
                <th scope="col">Próximo cobro</th>
                <th scope="col">Medio</th>
                <th scope="col">Estado</th>
              </>
            }
          >
            {rows.map((s) => (
              <tr key={s.id}>
                <td className="font-semibold">{s.student?.name ?? "—"}</td>
                <td>
                  <Link href={`/admin/cursos/${s.course_id}?tab=estudiantes`} className="hover:underline">{s.course?.title ?? "—"}</Link>
                  <span className="block text-xs text-muted">{MODALITY_NAME[s.modality]}</span>
                </td>
                <td className="text-right font-semibold tabular-nums">{money(s.amount, s.currency)}</td>
                <td className="text-muted">{when(s)}</td>
                <td className="text-muted">{s.method?.label ?? "Manual"}</td>
                <td><Badge tone={LABEL[s.bucket].tone}>{LABEL[s.bucket].text}</Badge></td>
              </tr>
            ))}
          </Table>
        )}
      </section>

      <Card>
        <CardHeader title="Grupos" />
        <ul className="divide-y divide-line">
          {groups.map((g) => {
            const n = waiting(g.id);
            const ready = n >= g.group_min_students;
            return (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-semibold">{g.title}</p>
                  <p className="text-sm text-muted">
                    {g.group_started_on ? `Abierto desde el ${longDay(g.group_started_on)}` : `${n} de ${g.group_min_students} cupos apartados`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <RowAction action={setGroupMinimum} fields={{ id: g.id }} ask={{ name: "min", question: `¿Con cuántos estudiantes abre el grupo de ${g.title}? Hoy son ${g.group_min_students}.`, required: true }}>
                    Cambiar mínimo
                  </RowAction>
                  {g.group_started_on ? (
                    <RowAction action={setGroupOpen} fields={{ id: g.id, open: "false" }} confirm="Los estudiantes actuales siguen igual. Los nuevos apartarán cupo hasta que abras otro grupo. ¿Continuar?">
                      Empezar otro grupo
                    </RowAction>
                  ) : ready ? (
                    <RowAction action={setGroupOpen} fields={{ id: g.id, open: "true" }} tone="brand" confirm={`¿Abrir el grupo de ${g.title}? Avisamos hoy a ${n} estudiantes y mañana se cobra su primer mes.`}>
                      Abrir grupo
                    </RowAction>
                  ) : (
                    <Badge>Faltan {g.group_min_students - n}</Badge>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
