"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const nowMs = () => Date.now();

/** Cuenta regresiva hasta que se abre el aula; al llegar la hora, recarga la página y aparece el aula. */
export function OpensIn({ at }: { at: number }) {
  const router = useRouter();
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    const t = setInterval(() => {
      const n = nowMs();
      setNow(n);
      if (n >= at) {
        clearInterval(t);
        router.refresh();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [at, router]);

  const left = Math.max(0, at - now);
  const h = Math.floor(left / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const s = Math.floor((left % 60_000) / 1000);
  const label =
    h > 0
      ? `${h} h ${m} min`
      : m > 0
        ? `${m} min ${String(s).padStart(2, "0")} s`
        : `${s} s`;
  return (
    <p>
      El aula se abre 15 minutos antes de la clase (30 para el maestro). Falta{" "}
      <strong
        className="text-paper tabular-nums"
        aria-live="off"
        suppressHydrationWarning
      >
        {label}
      </strong>
      : deja esta página abierta y se abrirá sola.
    </p>
  );
}
