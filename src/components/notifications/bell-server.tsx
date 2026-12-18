import { NotificationBell } from "@/components/notifications/bell";
import { myNotifications } from "@/lib/notifications";

/** Carga los avisos en el servidor y pinta la campana. Va dentro de un <Suspense>. */
export async function Notifications({ align }: { align?: "right" | "left" }) {
  const items = await myNotifications();
  if (!items) return null;
  return <NotificationBell items={items} align={align} />;
}
