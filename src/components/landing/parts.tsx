import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MessageCircle, PlayCircle, Plus, Radio, UserPlus, UserRound } from "lucide-react";
import AnimatedContent from "@/components/react-bits/AnimatedContent";
import { ArrowDot, tiltCard } from "@/components/home/sections";
import { contactLink } from "@/lib/business";
import { LANDINGS } from "@/lib/landings";
import type { LandingDetail } from "@/lib/landing-details";
import { type Course, formatPrice } from "@/lib/courses";
import { type EnabledModalities, offersOf } from "@/lib/modalities";
import { GUIDES } from "@/lib/guides";

const reveal = { distance: 28, duration: 0.8, ease: "expo.out", threshold: 0.15 } as const;

/** Botón de contacto: WhatsApp, correo o Instagram (lo que esté configurado); si no hay ninguno, crear la cuenta. */
export function ContactButton({ topic, className = "btn btn-ghost" }: { topic: string; className?: string }) {
  const contact = contactLink(`Hola, quiero información sobre las clases de ${topic.toLowerCase()} de ADN Music.`);
  return contact ? (
    <a href={contact.href} target="_blank" rel="noopener noreferrer" className={className}>
      <MessageCircle size={18} aria-hidden="true" /> {contact.label}
    </a>
  ) : (
    <Link href="/registro" className={className}>
      <UserPlus size={18} aria-hidden="true" /> Crear mi cuenta
    </Link>
  );
}

const FORMATS = [
  { icon: Radio, title: "En vivo grupal", body: "Clases con tu maestro y tu grupo, dentro de la plataforma." },
  { icon: UserRound, title: "1 a 1", body: "Clases personalizadas en el horario que acuerdes." },
  { icon: PlayCircle, title: "Cursos grabados", body: "Lecciones en video para practicar a tu ritmo." },
];

export function Formats({ title = "Elige cómo aprender." }: { title?: string }) {
  return (
    <section className="container-page py-20 md:py-28" aria-labelledby="t-formatos">
      <h2 id="t-formatos" className="display text-[clamp(2rem,5vw,3.5rem)]">{title}</h2>
      <AnimatedContent as="ul" {...reveal} stagger={0.08} className="mt-10 grid gap-px overflow-hidden rounded-3xl border border-line bg-line md:grid-cols-3">
        {FORMATS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="bg-ink p-8">
            <Icon size={26} className="text-brand" aria-hidden="true" />
            <h3 className="mt-6 text-xl font-black tracking-[-0.02em]">{title}</h3>
            <p className="mt-2 text-muted">{body}</p>
          </li>
        ))}
      </AnimatedContent>
    </section>
  );
}

/** Preguntas frecuentes como acordeón (sin JS: <details>). */
export function Faqs({ title, faqs }: { title: string; faqs: { q: string; a: string }[] }) {
  return (
    <section className="container-page grid gap-10 py-20 md:py-28 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="t-faq">
      <h2 id="t-faq" className="display text-[clamp(2rem,5vw,3.5rem)]">{title}</h2>
      <AnimatedContent {...reveal} stagger={0.06} className="border-t border-line">
        {faqs.map((f) => (
          <details key={f.q} className="group border-b border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-extrabold [&::-webkit-details-marker]:hidden">
              {f.q}
              <Plus size={22} aria-hidden="true" className="shrink-0 text-brand transition-transform duration-300 group-open:rotate-45" />
            </summary>
            <p className="-mt-2 max-w-2xl pb-6 text-muted">{f.a}</p>
          </details>
        ))}
      </AnimatedContent>
    </section>
  );
}

/** Tarjetas inclinadas hacia las demás páginas de clases (enlaces internos que también ayudan en Google). */
export function OtherClasses({ current, title = "Explora otras clases." }: { current?: string; title?: string }) {
  const list = LANDINGS.filter((l) => l.slug !== current);
  return (
    <section className="py-20 md:py-28" aria-labelledby="t-otras">
      <h2 id="t-otras" className="display container-page text-[clamp(2rem,5vw,3.5rem)]">{title}</h2>
      <AnimatedContent
        as="ul"
        direction="horizontal"
        distance={90}
        rotate={4}
        duration={0.9}
        ease="expo.out"
        stagger={0.07}
        threshold={0.1}
        className="mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto px-[max(1.25rem,calc((100vw_-_1180px)/2))] pt-6 pb-10 [scrollbar-width:none] md:px-[max(2rem,calc((100vw_-_1180px)/2))] [&::-webkit-scrollbar]:hidden"
      >
        {list.map((l, i) => (
          <li key={l.slug} className="shrink-0 snap-start">
            <Link href={`/clases/${l.slug}`} style={{ rotate: `${[-2.5, 2, -1.5, 2.5, -2, 1.5][i % 6]}deg` }} className={`${tiltCard} h-[20rem] w-[15rem] sm:w-[16.5rem]`}>
              <Image src={l.photo} alt="" fill sizes="264px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_35%,rgb(7_7_7/0.92)_100%)]" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
                <p className="display text-[1.6rem]">{l.name}</p>
                <ArrowDot />
              </div>
            </Link>
          </li>
        ))}
      </AnimatedContent>
    </section>
  );
}

export function FinalCta({ topic }: { topic: string }) {
  return (
    <section className="container-page pb-24 md:pb-32">
      <AnimatedContent {...reveal} distance={40} className="flex flex-col gap-8 rounded-[32px] bg-brand p-8 text-on-brand md:flex-row md:items-end md:justify-between md:p-14">
        <div>
          <p className="display text-[clamp(2.2rem,6vw,4.5rem)]">Tu primera clase empieza con una decisión.</p>
          <p className="mt-4 max-w-md text-on-brand/80">Cuéntanos qué quieres aprender y te ayudamos a elegir por dónde empezar.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ContactButton topic={topic} className="btn bg-ink text-paper hover:bg-ink-soft" />
          <Link href="/cursos" className="btn border-on-brand/40 text-on-brand hover:border-on-brand">
            Ver cursos <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </AnimatedContent>
    </section>
  );
}

/** Texto de fondo de una clase: título a la izquierda y lectura cómoda a la derecha. */
export function Details({ sections }: { sections: LandingDetail[] }) {
  return (
    <section className="border-y border-line bg-ink-soft">
      <div className="container-page divide-y divide-line">
        {sections.map((s) => (
          <div key={s.title} className="grid gap-6 py-14 md:py-20 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
            <h2 className="display text-[clamp(1.75rem,4vw,2.75rem)]">{s.title}</h2>
            <div className="max-w-2xl space-y-4 text-lg text-muted">
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.list && (
                <ul className="list-disc space-y-2 pl-5 marker:text-brand">
                  {s.list.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Comparación de clase grupal y 1 a 1. El precio sale de los cursos publicados de esa área;
 * si no hay ninguno, invita a preguntar (no se inventan precios).
 */
export function CompareFormats({ courses, enabled }: { courses: Course[]; enabled: EnabledModalities }) {
  const price = (key: "group" | "private") => {
    const list = courses.flatMap((c) => offersOf(c, enabled).filter((o) => o.key === key).map((o) => ({ value: o.price, currency: c.currency })));
    if (!list.length) return "Pregúntanos";
    const min = list.reduce((a, b) => (b.value < a.value ? b : a));
    return `${list.some((o) => o.value !== min.value) ? "Desde " : ""}${formatPrice(min.value, min.currency)}`;
  };
  const rows: [string, string, string][] = [
    ["Quiénes están", "Tu maestro y otros estudiantes de tu nivel", "Tu maestro y tú"],
    ["Horario", "El publicado en cada curso", "El que acuerdes con tu maestro"],
    ["Corrección", "Por turnos, y aprendes de lo que le corrigen a otros", "Toda la clase es sobre tu avance"],
    ["Te conviene si", "Quieres constancia, compañía y perder la pena", "Tienes una meta puntual o un horario difícil"],
    ["Precio", price("group"), price("private")],
  ];
  const cols = [...(enabled.group ? [{ i: 1, name: "En vivo grupal" }] : []), ...(enabled.private ? [{ i: 2, name: "1 a 1" }] : [])];
  if (!cols.length) return <Formats />;
  return (
    <section className="container-page py-20 md:py-28" aria-labelledby="t-comparar">
      <h2 id="t-comparar" className="display text-[clamp(2rem,5vw,3.5rem)]">{cols.length > 1 ? "Grupal o 1 a 1: cuál elegir." : "Cómo son las clases."}</h2>
      <div role="region" aria-labelledby="t-comparar" tabIndex={0} className="mt-10 overflow-x-auto rounded-3xl border border-line">
        <table className="w-full min-w-[34rem] text-left">
          <thead className="bg-surface">
            <tr>
              <td className="p-5" />
              {cols.map((c) => (
                <th key={c.name} scope="col" className="p-5 text-lg font-black">{c.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r[0]} className="align-top">
                <th scope="row" className="p-5 font-bold">{r[0]}</th>
                {cols.map((c) => (
                  <td key={c.name} className="p-5 text-muted">{r[c.i]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Guías gratuitas relacionadas con la clase. */
export function GuideLinks({ slugs, title = "Guías para practicar en casa." }: { slugs: string[]; title?: string }) {
  const list = GUIDES.filter((g) => slugs.includes(g.slug));
  if (!list.length) return null;
  return (
    <section className="container-page pb-20 md:pb-28" aria-labelledby="t-guias">
      <h2 id="t-guias" className="display text-[clamp(2rem,5vw,3.5rem)]">{title}</h2>
      <ul className="mt-10 border-t border-line">
        {list.map((g) => (
          <li key={g.slug} className="border-b border-line">
            <Link href={`/guias/${g.slug}`} className="group flex items-center justify-between gap-6 py-6 hover:text-brand">
              <span className="text-lg font-extrabold md:text-xl">{g.title}</span>
              <span className="flex shrink-0 items-center gap-3 text-sm text-muted">
                {g.minutes} min <ArrowUpRight size={20} aria-hidden="true" className="text-brand" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
