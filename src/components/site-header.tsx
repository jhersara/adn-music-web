"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Brand } from "./brand";
import { setSmoothScrollPaused } from "./motion/smooth-scroll";
import { browserClient } from "@/lib/supabase/browser";

const links = [
  { href: "/cursos", label: "Cursos" },
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/maestros", label: "Maestros" },
];

/**
 * ¿Hay sesión? Se lee en el navegador (de las cookies, sin ir al servidor) para que las páginas
 * públicas sigan saliendo de la caché. Mientras se averigua, se muestran los botones de visitante.
 */
function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const supabase = browserClient();
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const signedIn = useSignedIn();

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    setSmoothScrollPaused(open);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-6 md:h-20">
        <Brand />
        <nav aria-label="Navegación principal" className="hidden items-center gap-8 text-[13px] text-muted md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="transition-colors hover:text-paper">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-5">
          {signedIn ? (
            <Link href="/panel" className="btn btn-primary btn-sm">
              Mi panel
            </Link>
          ) : (
            <>
              <Link href="/login" className="hidden text-[13px] font-semibold hover:text-brand sm:inline">
                Iniciar sesión
              </Link>
              <Link href="/registro" className="btn btn-primary btn-sm">
                Comenzar
              </Link>
            </>
          )}
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full border border-line-strong md:hidden"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            aria-controls="menu-movil"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>

      <div
        id="menu-movil"
        hidden={!open}
        className="fixed inset-x-0 top-16 bottom-0 z-40 bg-ink md:hidden"
      >
        <nav aria-label="Menú móvil" className="container-page flex flex-col py-6">
          {[...links, signedIn ? { href: "/panel", label: "Mi panel" } : { href: "/login", label: "Iniciar sesión" }].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="display border-b border-line py-5 text-3xl"
            >
              {l.label}
            </Link>
          ))}
          {!signedIn && (
            <Link href="/registro" onClick={() => setOpen(false)} className="btn btn-primary mt-8">
              Crear mi cuenta
            </Link>
          )}
        </nav>
      </div>
    </>
  );
}
