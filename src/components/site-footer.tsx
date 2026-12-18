import Link from "next/link";
import { Brand } from "./brand";

async function CurrentYear() {
  "use cache";
  return new Date().getFullYear();
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line py-10">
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
