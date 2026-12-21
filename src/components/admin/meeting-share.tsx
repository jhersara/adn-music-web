"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  Globe,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  QrCode,
  RefreshCw,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { guestLink } from "@/lib/admin/meeting-actions";

export type ShareRoom = {
  id: string;
  name: string;
  /** "jueves 26 de diciembre, 7:00 p. m." o null si no tiene fecha. */
  when: string | null;
  manual: boolean;
  memberUrl: string;
  guest: { url: string; expires: string | null } | null;
};

const ask = (n: string, when: string | null) =>
  `Hola, te invito a «${n}»${when ? ` (${when}, hora Colombia)` : ""}.`;
const memberText = (r: ShareRoom) =>
  `${ask(r.name, r.when)} Entra con tu cuenta de ADN Music desde este enlace: ${r.memberUrl}`;
const guestText = (r: ShareRoom, url: string) =>
  `${ask(r.name, r.when)} Entra desde este enlace, no necesitas cuenta: ${url}`;

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("No pudimos copiar. Mantén presionado el texto para copiarlo.");
  }
}

/** Enlace con botón de copiar. */
export function CopyField({
  url,
  tone = "dark",
}: {
  url: string;
  tone?: "dark" | "brand";
}) {
  const [done, setDone] = useState(false);
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border p-1.5 pl-3.5 ${tone === "brand" ? "border-on-brand/25 bg-on-brand/10" : "border-line-strong bg-surface"}`}
    >
      <Link2 size={15} aria-hidden="true" className="shrink-0 opacity-70" />
      <span
        className="min-w-0 flex-1 truncate font-mono text-[13px]"
        title={url}
      >
        {url.replace(/^https?:\/\//, "")}
      </span>
      <button
        type="button"
        onClick={() => {
          void copy(url, "Enlace copiado.");
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        }}
        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${tone === "brand" ? "bg-on-brand text-brand" : "bg-paper text-ink"}`}
      >
        {done ? (
          <Check size={14} aria-hidden="true" />
        ) : (
          <Copy size={14} aria-hidden="true" />
        )}
        {done ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

/** Botón que abre la hoja para compartir una sala. */
export function ShareButton({
  room,
  label,
  className,
  startOn = "guest",
  icon = true,
}: {
  room: ShareRoom;
  label: string;
  className: string;
  startOn?: "member" | "guest";
  icon?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {icon && <Link2 size={14} aria-hidden="true" />} {label}
      </button>
      {open && (
        <ShareSheet
          room={room}
          startOn={startOn}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ShareSheet({
  room,
  startOn,
  onClose,
}: {
  room: ShareRoom;
  startOn: "member" | "guest";
  onClose: () => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState(startOn);
  const [guest, setGuest] = useState(room.guest);
  const [pending, start] = useTransition();
  const [qr, setQr] = useState<{ svg: string; png: string } | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const url = tab === "member" ? room.memberUrl : guest?.url;
  const text =
    tab === "member"
      ? memberText(room)
      : guest
        ? guestText(room, guest.url)
        : "";

  const run = (op: "generate" | "revoke") =>
    start(async () => {
      const res = await guestLink(room.id, op).catch(() => ({
        ok: false as const,
        message: "No se pudo completar.",
      }));
      if (!res.ok) return void toast.error(res.message);
      toast.success(res.message);
      setQr(null);
      setGuest(
        res.url
          ? {
              url: res.url,
              expires: res.expiresAt ? expires(res.expiresAt) : null,
            }
          : null,
      );
      router.refresh();
    });

  const showQr = async (target: string) => {
    const QR = await import("qrcode");
    const colors = { dark: "#0b0b0b", light: "#f7f4ee" };
    const [svg, png] = await Promise.all([
      QR.toString(target, { type: "svg", margin: 1, color: colors }),
      QR.toDataURL(target, { margin: 2, width: 720, color: colors }),
    ]);
    setQr({ svg, png });
  };

  const btn =
    "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line-strong px-3.5 text-sm font-bold hover:bg-surface-2";
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-black/70 sm:place-items-center sm:p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Compartir «${room.name}»`}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full min-w-0 max-w-lg overflow-x-hidden overflow-y-auto rounded-t-3xl border border-line-strong bg-surface p-6 shadow-2xl shadow-black/40 sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-bold">Compartir «{room.name}»</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:text-paper"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Para quién"
          className="mt-4 grid grid-cols-2 rounded-full border border-line p-1 text-xs font-bold"
        >
          {(
            [
              ["member", "Invitados de la academia"],
              ["guest", "Personas sin cuenta"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => {
                setTab(k);
                setQr(null);
              }}
              className={`rounded-full px-3 py-2 ${tab === k ? "bg-paper text-ink" : "text-muted hover:text-paper"}`}
            >
              {l}
            </button>
          ))}
        </div>

        <p className="mt-4 flex items-start gap-2 text-sm text-muted">
          {tab === "member" ? (
            <>
              <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0" />{" "}
              Entran con su cuenta y solo si están en la lista de invitados.
            </>
          ) : (
            <>
              <Globe size={15} aria-hidden="true" className="mt-0.5 shrink-0" />{" "}
              Escriben su nombre y entran, sin crear cuenta. El enlace vence
              solo y lo puedes desactivar cuando quieras.
            </>
          )}
        </p>

        {url ? (
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3">
            <CopyField url={url} />
            <p className="rounded-2xl bg-ink-soft p-4 text-sm leading-relaxed [overflow-wrap:anywhere] text-muted">
              {text}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={btn}
              >
                <MessageCircle size={15} aria-hidden="true" /> WhatsApp
              </a>
              <a
                href={`mailto:?subject=${encodeURIComponent(`Invitación: ${room.name}`)}&body=${encodeURIComponent(text)}`}
                className={btn}
              >
                <Mail size={15} aria-hidden="true" /> Correo
              </a>
              <button
                type="button"
                onClick={() => void copy(text, "Mensaje copiado.")}
                className={btn}
              >
                <Copy size={15} aria-hidden="true" /> Copiar mensaje
              </button>
              <button
                type="button"
                onClick={() => void showQr(url)}
                className={btn}
                aria-expanded={Boolean(qr)}
              >
                <QrCode size={15} aria-hidden="true" /> Código QR
              </button>
            </div>
            {qr && (
              <div className="grid justify-items-center gap-2 rounded-2xl border border-line p-4">
                <div
                  role="img"
                  aria-label="Código QR del enlace"
                  className="w-48 overflow-hidden rounded-xl [&_svg]:h-auto [&_svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: qr.svg }}
                />
                <a
                  href={qr.png}
                  download={`qr-${room.name.slice(0, 40)}.png`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-paper"
                >
                  <Download size={13} aria-hidden="true" /> Descargar para
                  imprimir o proyectar
                </a>
              </div>
            )}
            <dl className="mt-1 grid gap-2 border-t border-line pt-4 text-sm">
              {tab === "guest" && guest?.expires && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Vence</dt>
                  <dd className="text-right font-semibold">{guest.expires}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Entrada</dt>
                <dd className="text-right font-semibold">
                  {room.manual ? "El anfitrión aprueba a cada uno" : "Directa"}
                </dd>
              </div>
            </dl>
            {tab === "guest" && (
              <div className="flex flex-wrap gap-4 text-xs font-bold">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    confirm(
                      "¿Cambiar el enlace? El anterior dejará de servir.",
                    ) && run("generate")
                  }
                  className="inline-flex items-center gap-1 text-muted hover:text-paper disabled:opacity-50"
                >
                  <RefreshCw size={12} aria-hidden="true" /> Cambiar enlace
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    confirm(
                      "¿Desactivar el enlace? Nadie podrá entrar con él.",
                    ) && run("revoke")
                  }
                  className="text-danger hover:underline disabled:opacity-50"
                >
                  Desactivar
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5 grid gap-3 rounded-2xl border border-dashed border-line-strong p-5 text-sm">
            <p className="text-muted">
              Esta sala todavía no tiene enlace para personas sin cuenta. Créalo
              para invitar a alguien de fuera de la academia
              {room.manual ? "; tú apruebas cada entrada" : ""}.
            </p>
            <button
              type="button"
              disabled={pending}
              onClick={() => run("generate")}
              className="btn btn-sm btn-primary w-fit"
            >
              <Link2 size={15} aria-hidden="true" />{" "}
              {pending ? "Creando…" : "Crear enlace"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

/** Fecha de vencimiento en hora de Colombia. */
const expires = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
