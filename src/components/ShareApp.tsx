import { Share2 } from "lucide-react";

const LINK = "https://cinebox-oficial.vercel.app/baixar";
const MESSAGE = `🎬 *CINEBOX* — filmes e séries no celular e na TV!\n\n📲 Baixe o app:\n${LINK}\n\n🍿 É só instalar e entrar. Boa sessão!`;

/** Botão "Compartilhar no WhatsApp" com a mensagem pronta para convidar alguém a baixar o app. */
export function ShareApp({ className }: { className?: string }) {
  return (
    <a
      href={`https://wa.me/?text=${encodeURIComponent(MESSAGE)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={
        className ??
        "inline-flex items-center justify-center gap-2 rounded-full border border-gold-500/50 px-5 py-2.5 text-sm font-medium text-gold-300 transition hover:bg-gold-500/10 active:scale-95"
      }
    >
      <Share2 size={16} /> Compartilhar o app no WhatsApp
    </a>
  );
}
