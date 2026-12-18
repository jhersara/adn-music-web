"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "@/components/toast";
import { markNotificationsRead } from "@/lib/notification-actions";
import type { AppNotification } from "@/lib/notifications";

const SEEN_KEY = "adn-avisos-mostrados";
const WEEK = 7 * 24 * 60 * 60 * 1000;

function ago(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `hace ${d} d`;
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "America/Bogota" }).format(new Date(iso));
}

/** Campana con los avisos de la persona. Los avisos nuevos salen además como ventanita emergente, una sola vez. */
export function NotificationBell({ items, align = "right" }: { items: AppNotification[]; align?: "right" | "left" }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const unread = items.filter((n) => !n.read_at);

  // Ventanita emergente para los avisos nuevos que aún no se han mostrado en este navegador.
  useEffect(() => {
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    } catch {}
    const fresh = items.filter((n) => !n.read_at && !seen.includes(n.id) && Date.now() - new Date(n.created_at).getTime() < WEEK);
    if (!fresh.length) return;
    const timer = setTimeout(() => {
      fresh.slice(0, 3).forEach((n) => toast(n.title, { description: n.body ?? undefined, duration: 6000 }));
    }, 400);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...fresh.map((n) => n.id), ...seen].slice(0, 100)));
    } catch {}
    return () => clearTimeout(timer);
  }, [items]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={unread.length ? `Avisos, ${unread.length} sin leer` : "Avisos"}
        className="relative grid size-10 place-items-center rounded-full border border-line-strong text-muted transition-colors hover:text-paper"
      >
        <Bell size={18} aria-hidden="true" />
        {unread.length > 0 && (
          <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] leading-5 font-bold text-on-brand tabular-nums">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Avisos"
          className={`fixed inset-x-4 top-16 z-50 overflow-hidden rounded-2xl border border-line-strong bg-ink-soft shadow-2xl sm:absolute sm:inset-x-auto sm:top-12 sm:w-[22rem] ${align === "right" ? "sm:right-0" : "sm:left-0"}`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="text-sm font-bold">Avisos</p>
            {unread.length > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() => start(() => markNotificationsRead())}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-paper disabled:opacity-60"
              >
                <CheckCheck size={14} aria-hidden="true" /> Marcar todo como leído
              </button>
            )}
          </div>
          {items.length ? (
            <ul className="max-h-[60dvh] overflow-y-auto">
              {items.map((n) => {
                const content = (
                  <>
                    <span className="flex items-start gap-2">
                      {!n.read_at && <span aria-label="Sin leer" className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" />}
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{n.title}</span>
                        {n.body && <span className="mt-0.5 block text-xs text-muted">{n.body}</span>}
                        <span suppressHydrationWarning className="mt-1 block text-[11px] text-muted-2">{ago(n.created_at)}</span>
                      </span>
                    </span>
                  </>
                );
                const cls = `block border-b border-line px-4 py-3 last:border-b-0 ${n.read_at ? "opacity-70" : ""}`;
                return (
                  <li key={n.id}>
                    {n.link ? (
                      <Link
                        href={n.link}
                        onClick={() => {
                          setOpen(false);
                          if (!n.read_at) start(() => markNotificationsRead([n.id]));
                        }}
                        className={`${cls} hover:bg-surface`}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className={cls}>{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-6 text-sm text-muted">No tienes avisos todavía.</p>
          )}
        </div>
      )}
    </div>
  );
}
