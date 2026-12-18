import { NextResponse, type NextRequest } from "next/server";

/**
 * Wompi devuelve al estudiante a la ruta que usaba el sitio anterior (/dashboard/explorar?payment=success&id=…&env=…).
 * La función de pago es compartida con ese sitio, así que aquí solo reenviamos a la página de resultado.
 */
export function GET(request: NextRequest) {
  const from = request.nextUrl.searchParams;
  const to = new URL("/pago/resultado", request.nextUrl);
  for (const key of ["id", "env"]) {
    const value = from.get(key);
    if (value) to.searchParams.set(key, value);
  }
  return NextResponse.redirect(to);
}
