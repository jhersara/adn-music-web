"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { LiveRoomPreview } from "./live-room-preview";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Portada. Entrada: el titular sube frase por frase y luego el texto y los botones, con CSS
 * (clase hero-rise), así todo se pinta desde el primer cuadro sin esperar el JavaScript: el titular
 * es lo que Google mide como carga (LCP). GSAP solo trae el aula en vivo y, en escritorio, la
 * desplaza un poco más lento que el scroll (parallax suave).
 */
type HeroProps = { title: string; subtitle: string; ctaLabel: string; ctaHref: string; showMethod: boolean };

/** Parte el titular en frases (una por línea) y resalta en naranja las tres últimas palabras. */
function HeroTitle({ text }: { text: string }) {
  const sentences = text.trim().split(/(?<=[.!?])\s+/);
  const last = sentences.pop() ?? "";
  const words = last.split(/\s+/);
  const tail = words.length > 3 ? words.slice(-3) : words;
  const head = words.length > 3 ? words.slice(0, -3).join(" ") : "";
  return (
    <>
      {sentences.map((s, i) => (
        <span key={i} className="hero-rise block" style={{ animationDelay: `${i * 90}ms` }}>
          {s}
        </span>
      ))}
      <span className="hero-rise block" style={{ animationDelay: `${sentences.length * 90}ms` }}>
        {head && `${head} `}
        <span className="text-brand sm:whitespace-nowrap">{tail.join("\u00a0")}</span>
      </span>
    </>
  );
}

export function Hero({ title, subtitle, ctaLabel, ctaHref, showMethod }: HeroProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ defaults: { ease: "expo.out" } })
          .set("[data-hero-item]", { autoAlpha: 1 })
          .from("[data-hero-room]", { y: 32, autoAlpha: 0, duration: 1 }, 0.2);
      });

      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 1024px)", () => {
        gsap.to("[data-hero-parallax]", {
          yPercent: -12,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      className="container-page grid items-center gap-16 pt-10 pb-20 md:pt-16 lg:grid-cols-[1.2fr_1fr] lg:gap-12 lg:pb-28"
    >
      <div>
        <h1>
          <span className="hero-rise hero-soft mb-5 block text-xs font-extrabold tracking-[0.16em] text-brand uppercase">Academia de música online</span>{" "}
          <span className="display block text-[clamp(2.25rem,10.5vw,6rem)]">
            <HeroTitle text={title} />
          </span>
        </h1>
        <p className="hero-rise hero-soft mt-6 max-w-[34rem] text-lg text-muted md:text-xl" style={{ animationDelay: "300ms" }}>
          {subtitle}
        </p>
        <div className="hero-rise hero-soft mt-9 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "380ms" }}>
          <Link href={ctaHref} className="btn btn-primary">
            {ctaLabel} <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          {showMethod && (
            <Link href="#como-funciona" className="btn btn-ghost">
              Conoce el método <ArrowDown size={18} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      <div data-hero-parallax>
        <div data-hero-item data-hero-room>
          <LiveRoomPreview />
        </div>
      </div>
    </section>
  );
}
