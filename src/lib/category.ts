/** Canto y técnica vocal son el mismo curso: la categoría antigua "vocal_technique" cuenta como canto. */
export const mainCategory = (v: string) => (v === "vocal_technique" ? "voice" : v);
