import type { Metadata } from "next";
import { Smartphone, Tv } from "lucide-react";
import { ApkButton } from "@/components/ApkButton";
import { ShareApp } from "@/components/ShareApp";

export const metadata: Metadata = {
  title: "Baixar o app",
  description: "Instale o app CINEBOX no celular Android, no iPhone ou na TV (Android TV, Google TV, Fire TV).",
};

export default function BaixarPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 pb-10 pt-24 sm:px-6">
      <h1 className="font-display text-3xl text-white">Baixar o app CINEBOX</h1>
      <p className="mt-2 text-sm text-zinc-400">O mesmo app serve para o celular Android e para a TV. Na TV ele muda sozinho para o visual de TV.</p>

      <ApkButton variant="android">Baixar o app (Android)</ApkButton>
      <ApkButton variant="tv">Baixar o app (TV)</ApkButton>

      <div className="mt-3 flex justify-center">
        <ShareApp />
      </div>

      <section className="mt-10 rounded-2xl border border-white/10 bg-ink-800 p-5">
        <h2 className="flex items-center gap-2 font-display text-lg text-gold-300">
          <Tv size={18} /> Instalar na TV (Android TV, Google TV, Fire TV)
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-zinc-300">
          <li>
            Na loja de apps da TV, instale o <b>Downloader</b> (gratuito).
          </li>
          <li>
            Abra o Downloader e, na barra de endereço, digite: <b className="text-gold-300">cinebox-oficial.vercel.app/baixar</b> e toque em <b>Ir</b>.
          </li>
          <li>
            Na página, escolha <b>Baixar o app (TV)</b> e depois <b>Instalar</b>.
          </li>
          <li>
            Se a TV pedir, permita instalar apps de fonte desconhecida para o Downloader (é só na primeira vez).
          </li>
          <li>Abra o CINEBOX pela lista de apps e entre com a sua conta.</li>
        </ol>
        <p className="mt-3 text-xs text-zinc-500">
          Smart TVs Samsung (Tizen) e LG (webOS) não instalam apps Android. Funciona em Android TV, Google TV, Fire TV e TV Box Android.
        </p>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-ink-800 p-5">
        <h2 className="flex items-center gap-2 font-display text-lg text-gold-300">
          <Smartphone size={18} /> Instalar no celular Android
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-zinc-300">
          <li>Toque em <b>Baixar o app</b> acima.</li>
          <li>Abra o arquivo baixado e, se o celular pedir, permita instalar de fonte desconhecida.</li>
          <li>Toque em <b>Instalar</b>.</li>
        </ol>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-ink-800 p-5">
        <h2 className="flex items-center gap-2 font-display text-lg text-gold-300">
          <Smartphone size={18} /> Instalar no iPhone
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-zinc-300">
          <li>Abra este site no <b>Safari</b> (não funciona pelo Chrome do iPhone).</li>
          <li>Toque no botão <b>Compartilhar</b> (quadrado com uma seta para cima, embaixo da tela).</li>
          <li>Role e toque em <b>Adicionar à Tela de Início</b>, depois em <b>Adicionar</b>.</li>
          <li>Abra o <b>CINEBOX</b> pelo novo ícone na tela inicial. Ele abre em tela cheia, como um app.</li>
        </ol>
        <p className="mt-3 text-xs text-zinc-500">
          No iPhone não há download offline nem envio de vídeo com o app fechado. Assistir, login, lista e o resto funcionam normalmente.
        </p>
      </section>
    </main>
  );
}
