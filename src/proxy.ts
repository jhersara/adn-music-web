import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { teacherSlugs, UUID } from "@/lib/teacher-slug";

const PROTECTED = ["/panel", "/docente", "/cuenta", "/admin", "/aula", "/reunion"];
const AUTH_PAGES = ["/login", "/registro"];

/**
 * Refresca la sesión de Supabase en cada navegación y protege las rutas privadas.
 * La autorización real de los datos la hace RLS en la base de datos.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getClaims valida el JWT; no confíes en getSession() del lado del servidor.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!signedIn && PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  // Perfiles de maestro con la dirección vieja (/maestros/<id>): redirección permanente a /maestros/<nombre>,
  // para que Google pase el valor de la dirección vieja a la nueva.
  const legacy = /^\/maestros\/([^/]+)\/?$/.exec(pathname)?.[1];
  if (legacy && UUID.test(legacy)) {
    const { data: teachers } = await supabase.from("profiles").select("id,name").eq("role", "teacher").eq("is_active", true);
    const slug = teachers && teacherSlugs(teachers).get(legacy.toLowerCase());
    if (slug) {
      const url = request.nextUrl.clone();
      url.pathname = `/maestros/${slug}`;
      return NextResponse.redirect(url, 308);
    }
  }

  if (signedIn && AUTH_PAGES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/panel";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"],
};
