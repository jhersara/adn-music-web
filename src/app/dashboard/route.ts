import { NextResponse, type NextRequest } from "next/server";

/** Ruta del sitio anterior (pagos de clases personalizadas): lleva al panel nuevo. */
export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/panel", request.nextUrl));
}
