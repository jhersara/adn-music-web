import { z } from "zod";
import { MODALITIES, type ModalityKey } from "@/lib/modalities";

/**
 * Validación de las modalidades de un curso (precio, precio normal, nota y beneficios de cada tarjeta).
 * La usan el formulario del administrador y el del maestro.
 */

const KEYS = MODALITIES.map((m) => m.key);

const money = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."))))
  .pipe(z.number({ message: "Escribe un número." }).min(0, "No puede ser negativo.").max(99_999_999, "Es demasiado alto.").nullable());

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

const points = z
  .string()
  .transform((v) =>
    v
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 8)
      .join("\n"),
  )
  .pipe(z.string().max(600, "Usa máximo 600 caracteres en los beneficios."))
  .transform((v) => (v === "" ? null : v));

export const offerShape = {
  offers_recorded: z.boolean(),
  price_recorded: money,
  list_price_recorded: money,
  note_recorded: text(60),
  points_recorded: points,
  offers_private: z.boolean(),
  price_private: money,
  list_price_private: money,
  note_private: text(60),
  points_private: points,
  offers_group: z.boolean(),
  price_group: money,
  list_price_group: money,
  note_group: text(60),
  points_group: points,
  recommended_modality: z.enum(["", ...KEYS]).transform((v) => (v === "" ? null : (v as ModalityKey))),
};

type OfferValues = { [K in keyof typeof offerShape]: z.infer<(typeof offerShape)[K]> };

/** Al menos una modalidad, cada una con precio, y el precio normal por encima del precio. */
export function checkOffers(c: OfferValues, ctx: z.RefinementCtx) {
  const on = KEYS.filter((k) => c[`offers_${k}`]);
  if (!on.length) ctx.addIssue({ code: "custom", path: ["offers"], message: "Enciende al menos una modalidad." });
  for (const k of on) {
    const price = c[`price_${k}`];
    const list = c[`list_price_${k}`];
    if (price === null) ctx.addIssue({ code: "custom", path: [`price_${k}`], message: "Escribe el precio (o marca Gratis)." });
    if (price !== null && list !== null && list <= price)
      ctx.addIssue({ code: "custom", path: [`list_price_${k}`], message: "El precio normal debe ser mayor que el precio." });
  }
}

/** Lo que no se ofrece no guarda precio, nota ni beneficios; la tarjeta destacada debe ser una que se ofrece. */
export function cleanOffers<T extends OfferValues>(c: T): T {
  const out = { ...c };
  for (const k of KEYS) {
    if (!c[`offers_${k}`]) {
      out[`price_${k}`] = null;
      out[`list_price_${k}`] = null;
      out[`note_${k}`] = null;
      out[`points_${k}`] = null;
    }
  }
  if (out.recommended_modality && !c[`offers_${out.recommended_modality}`]) out.recommended_modality = null;
  return out;
}

/** Lee los campos del formulario. "Gratis" marcado guarda el precio en 0. */
export function readOffers(fd: FormData) {
  const g = (k: string) => String(fd.get(k) ?? "");
  const out: Record<string, string | boolean> = { recommended_modality: g("recommended_modality") };
  for (const k of KEYS) {
    out[`offers_${k}`] = fd.get(`offers_${k}`) === "on";
    out[`price_${k}`] = fd.get(`free_${k}`) === "on" ? "0" : g(`price_${k}`);
    out[`list_price_${k}`] = g(`list_price_${k}`);
    out[`note_${k}`] = g(`note_${k}`);
    out[`points_${k}`] = g(`points_${k}`);
  }
  return out;
}
