import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/lib/database.types";

// Áreas que exigem login. A checagem de administrador é feita no servidor
// (requireAdmin) e no banco (RLS); aqui é apenas um redirecionamento rápido.
const PROTECTED = ["/minha-lista", "/continuar", "/perfil", "/premium", "/assistir", "/aparelhos", "/admin"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    supabaseUrl(),
    supabaseKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Renova a sessão (cookies) e valida o token.
  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  if (!loggedIn && PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Só roda nas áreas que dependem de login. As páginas públicas (início, catálogo,
  // detalhes) não passam pelo proxy, então podem ser servidas do cache.
  matcher: [
    "/minha-lista/:path*",
    "/continuar/:path*",
    "/perfil/:path*",
    "/premium/:path*",
    "/assistir/:path*",
    "/admin/:path*",
    "/api/admin/:path*",
  ],
};
