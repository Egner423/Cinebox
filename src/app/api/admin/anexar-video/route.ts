import { NextResponse, type NextRequest } from "next/server";
import { attachBunnyVideo } from "@/app/admin/bunny-actions";
import { createServerSupabase } from "@/lib/supabase/server";

/** Usada pelo serviço de envio do app Android para ligar o vídeo ao título quando o app está fechado. */
export async function POST(req: NextRequest) {
  if (req.headers.get("x-cinebox-app") !== "1") return NextResponse.json({ ok: false }, { status: 403 });
  const sb = await createServerSupabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false }, { status: 401 });
  const { data: prof } = await sb.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (prof?.role !== "admin") return NextResponse.json({ ok: false }, { status: 403 });
  let body: { kind?: string; id?: string; playbackUrl?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if ((body.kind !== "movie" && body.kind !== "episode") || !body.id || !body.playbackUrl) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const r = await attachBunnyVideo(body.kind, body.id, body.playbackUrl);
  return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : 422 });
}
