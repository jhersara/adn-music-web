"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { LiveRoomPreview } from "./live-room-preview";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/**
 * Portada. Entrada: el titular sube línea por línea, luego texto y botones,
 * y el aula en vivo llega un poco después. En escritorio, el aula se desplaza
 * un poco más lento que el scroll (parallax suave).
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
        <span key={i}>
          {s}
          <br />
        </span>
      ))}
      {head && `${head} `}
      <span className="text-brand sm:whitespace-nowrap">{tail.join("\u00a0")}</span>
    </>
  );
}

export function Hero({ title, subtitle, ctaLabel, ctaHref, showMethod }: HeroProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const title = root.current!.querySelector<HTMLElement>("h1")!;
        let split: SplitText | null = null;

        const run = () => {
          split = new SplitText(title, { type: "lines", linesClass: "hero-line" });
          const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
          tl.set("[data-hero-item]", { autoAlpha: 1 })
            .from(split.lines, { yPercent: 60, autoAlpha: 0, duration: 0.9, stagger: 0.09 })
            .from("[data-hero-fade]", { y: 16, autoAlpha: 0, duration: 0.7, stagger: 0.08 }, "-=0.6")
            .from("[data-hero-room]", { y: 32, autoAlpha: 0, duration: 1 }, 0.2)
            .add(() => split?.revert());
        };

        // Espera la fuente para que las líneas se corten donde corresponde.
        if (document.fonts?.status === "loaded") run();
        else document.fonts.ready.then(run);

        return () => split?.revert();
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
        <h1 data-hero-item className="display text-[clamp(2.25rem,10.5vw,6rem)]">
          <HeroTitle text={title} />
        </h1>
        <p data-hero-item data-hero-fade className="mt-6 max-w-[34rem] text-lg text-muted md:text-xl">
          {subtitle}
        </p>
        <div data-hero-item data-hero-fade className="mt-9 flex flex-col gap-3 sm:flex-row">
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
