/** Suscripción mensual: textos y fechas que usan el servidor y el navegador. Las reglas viven en la base de datos. */

export type SubscriptionStatus = "waiting" | "pending" | "active" | "past_due" | "paused" | "cancelled";

export type Subscription = {
  id: string;
  status: SubscriptionStatus;
  modality: "private" | "group";
  amount: number;
  first_discount: number;
  currency: string;
  due_on: string | null;
  next_charge_on: string | null;
  cancel_at_period_end: boolean;
  started_at: string | null;
  created_at: string;
};

export const MODALITY_NAME: Record<string, string> = { private: "Clases 1 a 1", group: "Clases grupales en vivo", recorded: "Pregrabado" };

/** Medio de pago elegido, listo para enviarse. El token lo entrega Wompi: aquí nunca pasan datos de tarjetas. */
export type PayMethod = { type: "CARD" | "NEQUI"; token: string; terms: string; personal: string };

export type PayResult = { status: "paid" | "pending" | "failed" | "waiting" | "saved" | "redirect"; url?: string } | { error: string };

export type PaySetup = {
  publicKey: string;
  contracts: { terms: { token: string; url: string }; personal: { token: string; url: string } };
};

const DAY = { timeZone: "UTC" } as const;

/** «22 de enero» a partir de una fecha sin hora (2027-01-22). */
export const longDay = (iso: string) => new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", ...DAY }).format(new Date(`${iso}T00:00:00Z`));

/** Hoy en Colombia, como 2027-01-22. */
export const todayInColombia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());

/** El mismo día del mes siguiente; si ese mes es más corto, su último día (igual que en la base). */
export function nextMonth(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
}
