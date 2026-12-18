import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="container-page flex min-h-[60dvh] flex-col justify-center py-24">
        <p className="text-sm font-bold text-brand">Error 404</p>
        <h1 className="display mt-4 max-w-3xl text-[clamp(2.5rem,8vw,5.5rem)]">Esta página no está en el repertorio.</h1>
        <p className="mt-6 max-w-md text-muted">Puede que el enlace haya cambiado o que el curso ya no esté disponible.</p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <Link href="/cursos" className="btn btn-primary">
            Ver cursos <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <Link href="/" className="btn btn-ghost">
            Ir al inicio
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
