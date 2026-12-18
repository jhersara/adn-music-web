import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";
import { SITE_URL } from "@/lib/env";

/** Destino de los enlaces de correo (confirmar cuenta, recuperar contraseña) y del regreso desde Google. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // La dirección pública del sitio (no la interna del servidor, que detrás de un túnel o proxy es localhost).
  const origin = SITE_URL.replace(/\/$/, "");
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  // Google devuelve ?error=… cuando la persona cancela o el proveedor falla.
  if (searchParams.get("error")) return NextResponse.redirect(`${origin}/login?error=google`);

  const supabase = await createClient();
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("missing") };

  if (error) {
    // Algunas apps de correo abren el enlace dos veces: la primera ya inició la sesión y la segunda
    // encuentra el código gastado. Si ya hay sesión, seguimos en vez de mostrar un error falso.
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims?.sub) return NextResponse.redirect(`${origin}/login?error=enlace`);
  }
  return NextResponse.redirect(`${origin}${next}`);
}
