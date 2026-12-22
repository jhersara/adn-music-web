import { BUSINESS, INSTAGRAM_CHAT } from "@/lib/business";

/**
 * Medios de contacto que estén configurados, dentro de una frase («Escríbenos … al correo x o por WhatsApp»)
 * o como lista corta (list). Solo muestra los que existen: nunca un hueco por llenar.
 */
export function ContactWays({ list = false }: { list?: boolean }) {
  const ways = [
    BUSINESS.email && <>{!list && "al correo "}<strong>{BUSINESS.email}</strong></>,
    BUSINESS.whatsapp && <>{list ? "WhatsApp " : "por WhatsApp al "}<strong>+{BUSINESS.whatsapp}</strong></>,
    INSTAGRAM_CHAT && (
      <>
        {list ? "Instagram " : "por mensaje directo de Instagram a "}
        <a href={INSTAGRAM_CHAT.href} target="_blank" rel="noopener noreferrer" className="font-bold text-brand hover:underline">
          @{INSTAGRAM_CHAT.user}
        </a>
      </>
    ),
  ].filter(Boolean);
  if (!ways.length) return <>por nuestros canales oficiales</>;
  return ways.map((way, i) => (
    <span key={i}>
      {i > 0 && (i === ways.length - 1 ? " o " : ", ")}
      {way}
    </span>
  ));
}
