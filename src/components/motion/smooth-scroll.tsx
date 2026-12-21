"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

let instance: Lenis | null = null;

/** Detiene o reanuda el scroll suave (por ejemplo, con el menú móvil abierto). */
export function setSmoothScrollPaused(paused: boolean) {
  if (!instance) return;
  if (paused) instance.stop();
  else instance.start();
}

/**
 * Scroll suave con Lenis, sincronizado con el reloj de GSAP para que
 * ScrollTrigger lea la misma posición. No se activa con movimiento reducido
 * ni en pantallas táctiles (ahí manda el scroll nativo).
 */
export function SmoothScroll() {
  // El panel de administración y el aula virtual usan scroll nativo (tablas, formularios, chat).
  const path = usePathname();
  const isAdmin = path.startsWith("/admin") || path.startsWith("/aula") || path.startsWith("/reunion") || path.startsWith("/r/");

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches || isAdmin) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => 1 - Math.pow(1 - t, 4),
      anchors: { offset: -80 },
      autoRaf: false,
    });
    instance = lenis;

    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const onChange = () => {
      if (media.matches) lenis.destroy();
    };
    media.addEventListener("change", onChange);

    return () => {
      media.removeEventListener("change", onChange);
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      instance = null;
    };
  }, [isAdmin]);

  return null;
}
