import Link from "next/link";
import { Brand } from "./brand";
import { LANDINGS } from "@/lib/landings";
import { BUSINESS, whatsappLink } from "@/lib/business";

async function CurrentYear() {
  "use cache";
  return new Date().getFullYear();
}

export function SiteFooter() {
  const whatsapp = whatsappLink("Hola, quiero información sobre las clases de ADN Music.");
  const contact = [
    ...(BUSINESS.email ? [{ name: BUSINESS.email, url: `mailto:${BUSINESS.email}` }] : []),
    ...(whatsapp ? [{ name: "WhatsApp", url: whatsapp }] : []),
    ...BUSINESS.socials,
  ];
  return (
    <footer className="border-t border-line py-10">
      <nav aria-label="Clases de música online" className="container-page mb-10 grid gap-4 border-b border-line pb-10 md:grid-cols-[auto_1fr] md:gap-10">
        <Link href="/clases" className="text-sm font-extrabold hover:text-brand">Clases de música online</Link>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted">
          {LANDINGS.map((l) => (
            <li key={l.slug}>
              <Link href={`/clases/${l.slug}`} className="hover:text-paper">{l.eyebrow}</Link>
            </li>
          ))}
        </ul>
      </nav>
      {contact.length > 0 && (
        <nav aria-label="Contacto y redes sociales" className="container-page mb-10 flex flex-wrap gap-x-6 gap-y-2 border-b border-line pb-10 text-[13px] text-muted">
          {contact.map((c) => (
            <a key={c.url} href={c.url} rel={c.url.startsWith("http") ? "me noopener" : undefined} target={c.url.startsWith("http") ? "_blank" : undefined} className="hover:text-paper">
              {c.name}
            </a>
          ))}
        </nav>
      )}
      <div className="container-page flex flex-col gap-6 text-[13px] text-muted md:flex-row md:items-center md:justify-between">
        <Brand />
        <p>Academia de música online con maestros reales.</p>
        <nav aria-label="Más enlaces" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/guias" className="hover:text-paper">Guías</Link>
          <Link href="/glosario" className="hover:text-paper">Glosario</Link>
          <Link href="/privacidad" className="hover:text-paper">Privacidad</Link>
          <Link href="/terminos" className="hover:text-paper">Términos</Link>
        </nav>
        <span>© <CurrentYear /> ADN Music</span>
      </div>
    </footer>
  );
}
