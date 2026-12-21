"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SKIP = ["/admin", "/auth", "/cuenta", "/propuesta"];
/** Última ruta contada: evita contar dos veces la misma vista (React repite efectos en desarrollo). */
let lastCounted = "";

/** Identificador anónimo de la visita (dura lo que dura la pestaña; no identifica a la persona). */
function visitId() {
  try {
    let id = sessionStorage.getItem("adn-visit");
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem("adn-visit", id);
    }
    return id;
  } catch {
    return null;
  }
}

/**
 * Cuenta las páginas vistas del sitio público para la analítica del panel.
 * No envía datos personales: solo la ruta (sin parámetros) y un identificador de visita al azar.
 */
export function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!URL || !KEY || SKIP.some((p) => pathname.startsWith(p))) return;
    if (navigator.doNotTrack === "1" || pathname === lastCounted) return;
    lastCounted = pathname;
    const session = visitId();
    if (!session) return;
    const event = /^\/cursos\/[^/]+$/.test(pathname) ? "course_view" : "page_view";
    const send = (name: string) =>
      fetch(`${URL}/rest/v1/rpc/track_analytics_event`, {
        method: "POST",
        keepalive: true,
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ p_event_name: name, p_page_path: pathname.slice(0, 500), p_session_id: session, p_metadata: {} }),
      }).catch(() => {});
    void send("page_view");
    if (event === "course_view") void send("course_view");
  }, [pathname]);

  return null;
}
