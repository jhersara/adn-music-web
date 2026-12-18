import Link from "next/link";
import { SYMBOL_PATH, WORDMARK_PATH, WORDMARK_PLAY_PATH, WORDMARK_VIEWBOX } from "@/components/brand-paths";

/** Símbolo: círculo naranja con «ADN» calado; el hueco de la D es el botón de reproducir. */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" aria-hidden="true" className={`size-8 shrink-0 text-brand ${className}`}>
      <path fill="currentColor" fillRule="evenodd" d={SYMBOL_PATH} />
    </svg>
  );
}

/** Logotipo «ADN MUSIC»: letras en el color del texto y el play en naranja. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox={WORDMARK_VIEWBOX} aria-hidden="true" className={`w-auto shrink-0 ${className}`}>
      <path fill="currentColor" fillRule="evenodd" d={WORDMARK_PATH} />
      <path fill="var(--color-brand)" d={WORDMARK_PLAY_PATH} />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" aria-label="ADN Music, inicio" className="inline-flex items-center py-1">
      <Wordmark className="h-[15px]" />
    </Link>
  );
}
