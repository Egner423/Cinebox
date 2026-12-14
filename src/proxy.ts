import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/lib/database.types";

// O app inteiro exige conta: sem login só abrem a entrada, o cadastro e a confirmação de e-mail.
// A checagem de administrador é feita no servidor (requireAdmin) e no banco (RLS);
// aqui é apenas um redirecionamento rápido.
const PUBLIC = ["/entrar", "/cadastro", "/auth"];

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

  if (!loggedIn && !PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Todas as páginas, exceto arquivos do sistema (imagens, ícones, manifesto) e as APIs, que se protegem sozinhas.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons|manifest.webmanifest|robots.txt|sitemap.xml|api/).*)"],
};
