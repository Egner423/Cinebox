import { getBrowserClient } from "@/lib/supabase/browser";

export type Kind = "avatar" | "cover";
export type Adjust = { zoom: number; ox: number; oy: number };
export const SIZES: Record<Kind, [number, number]> = { avatar: [400, 400], cover: [1200, 400] };

export async function loadBitmap(file: File): Promise<ImageBitmap> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha uma imagem.");
  try {
    return await createImageBitmap(file);
  } catch {
    throw new Error("Não foi possível abrir essa imagem. Tente outra.");
  }
}

/** Desenha o recorte: zoom ≥ 1 e deslocamento ox/oy entre -1 e 1. */
export function drawCrop(ctx: CanvasRenderingContext2D, bmp: ImageBitmap, w: number, h: number, a: Adjust) {
  const scale = Math.max(w / bmp.width, h / bmp.height) * a.zoom;
  const sw = w / scale;
  const sh = h / scale;
  const sx = (bmp.width - sw) / 2 + a.ox * ((bmp.width - sw) / 2);
  const sy = (bmp.height - sh) / 2 + a.oy * ((bmp.height - sh) / 2);
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
}

/** Envia o recorte como JPEG (até ~1 MB). Devolve o caminho no bucket. */
export async function uploadCropped(bmp: ImageBitmap, kind: Kind, adj: Adjust): Promise<string> {
  const [w, h] = SIZES[kind];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível processar a imagem.");
  drawCrop(ctx, bmp, w, h, adj);
  let q = 0.85;
  let blob: Blob | null = null;
  while (q > 0.4) {
    blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= 900_000) break;
    q -= 0.15;
  }
  if (!blob || blob.size > 1_000_000) throw new Error("A imagem ficou muito grande. Tente outra.");
  const sb = getBrowserClient();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) throw new Error("Entre na sua conta de novo.");
  const path = `${u.user.id}/${kind}-${Date.now()}.jpg`;
  const { error } = await sb.storage.from("profile-media").upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw new Error("Não foi possível enviar a foto. Tente de novo.");
  return path;
}
