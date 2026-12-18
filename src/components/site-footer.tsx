import Link from "next/link";
import { Brand } from "./brand";
import { LANDINGS } from "@/lib/landings";

async function CurrentYear() {
  "use cache";
  return new Date().getFullYear();
}

export function SiteFooter() {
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
      <div className="container-page flex flex-col gap-6 text-[13px] text-muted md:flex-row md:items-center md:justify-between">
        <Brand />
        <p>Academia de música online con maestros reales.</p>
        <nav aria-label="Enlaces legales" className="flex gap-6">
          <Link href="/privacidad" className="hover:text-paper">Privacidad</Link>
          <Link href="/terminos" className="hover:text-paper">Términos</Link>
        </nav>
        <span>© <CurrentYear /> ADN Music</span>
      </div>
    </footer>
  );
}
