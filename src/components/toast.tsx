"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import { Toaster as Sonner, toast } from "sonner";

/** Avisos emergentes del sitio: aparecen arriba, se cierran solos y se pueden descartar deslizando. */
export function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      duration={4000}
      visibleToasts={3}
      gap={10}
      offset={20}
      mobileOffset={14}
      containerAriaLabel="Notificaciones"
      icons={{
        success: <CheckCircle2 size={18} className="text-success" aria-hidden="true" />,
        error: <TriangleAlert size={18} className="text-danger" aria-hidden="true" />,
        info: <Info size={18} className="text-brand" aria-hidden="true" />,
        loading: <LoaderCircle size={18} className="animate-spin text-muted" aria-hidden="true" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-start gap-3 rounded-2xl border border-line-strong bg-surface-2/95 px-4 py-3.5 text-sm text-paper shadow-[0_18px_50px_-12px_rgb(0_0_0/0.8)] backdrop-blur",
          title: "font-bold leading-snug",
          description: "mt-0.5 text-muted",
          icon: "mt-px shrink-0",
          success: "border-success/40",
          error: "border-danger/50",
          closeButton: "border-line-strong bg-surface-3 text-paper",
        },
      }}
    />
  );
}

/**
 * Muestra el resultado de una acción como aviso emergente, una sola vez por respuesta.
 * `at` cambia con cada respuesta del servidor; así el mismo mensaje se puede repetir.
 */
export function useResultToast(at: number | undefined, ok: boolean | undefined, message: string | undefined) {
  const last = useRef(at);
  useEffect(() => {
    if (!at || at === last.current || !message) return;
    last.current = at;
    if (ok) toast.success(message);
    else toast.error(message);
  }, [at, ok, message]);
}

/** Aviso al llegar a una página (por ejemplo, después de crear o borrar algo y volver). */
export function FlashToast({ message, kind = "success" }: { message: string; kind?: "success" | "info" }) {
  useEffect(() => {
    // Espera un instante para que el aviso no se pierda en la transición de página.
    const t = setTimeout(() => (kind === "info" ? toast.info(message) : toast.success(message)), 50);
    return () => clearTimeout(t);
  }, [message, kind]);
  return null;
}

export { toast };
