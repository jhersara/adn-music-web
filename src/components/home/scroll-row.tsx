"use client";

import { useRef, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import AnimatedContent from "@/components/react-bits/AnimatedContent";

/**
 * Fila de tarjetas que se desliza de lado. En el celular se arrastra con el dedo;
 * en el computador también tiene flechas, porque no todos los ratones desplazan de lado.
 * Al aparecer en pantalla, las tarjetas entran desde la derecha una tras otra,
 * como cartas que se reparten.
 */
export function ScrollRow({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (dir: 1 | -1) => {
    const el = ref.current?.querySelector("ul");
    if (!el) return;
    const card = el.querySelector("li");
    const step = card ? card.getBoundingClientRect().width + 20 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <div ref={ref} className={className}>
      <AnimatedContent
        as="ul"
        aria-label={label}
        direction="horizontal"
        distance={90}
        rotate={4}
        duration={0.9}
        ease="expo.out"
        stagger={0.07}
        threshold={0.1}
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-[max(1.25rem,calc((100vw_-_1180px)/2))] pt-6 pb-10 [scrollbar-width:none] md:px-[max(2rem,calc((100vw_-_1180px)/2))] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </AnimatedContent>
      <div className="container-page hidden justify-end gap-2 md:flex">
        <button type="button" onClick={() => move(-1)} aria-label="Anterior" className="grid size-11 place-items-center rounded-full border border-line-strong transition-colors hover:border-paper">
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => move(1)} aria-label="Siguiente" className="grid size-11 place-items-center rounded-full border border-line-strong transition-colors hover:border-paper">
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
