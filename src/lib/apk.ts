/**
 * Endereço do APK para baixar de dentro do app.
 * Apps novos (build 26 ou mais) entregam o download ao navegador do celular, então usam o endereço oficial.
 * Apps antigos não sabem baixar arquivos: para eles o APK é chamado por um domínio extra (abre fora do app).
 */
const LEGACY_EXTERNAL = "https://cinebox-egne1.vercel.app/CINEBOX.apk";

export function apkUrlForApp(userAgent: string): string {
  const m = /CineboxApp\/(\d+)/.exec(userAgent);
  return m && Number(m[1]) >= 26 ? "/CINEBOX.apk" : LEGACY_EXTERNAL;
}
