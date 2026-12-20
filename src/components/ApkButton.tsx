"use client";

import { useEffect, useState } from "react";
import { Download, Tv } from "lucide-react";
import { cn } from "@/lib/utils";

const LOCAL = "/CINEBOX.apk";
// Dentro do app, o Android só baixa arquivos pelo navegador do celular. O app abre endereços de outro
// domínio fora dele, e este é o mesmo site (mesmo arquivo), então o download funciona.
const EXTERNAL = "https://cinebox-egne1.vercel.app/CINEBOX.apk";

export function ApkButton({ variant, children }: { variant: "android" | "tv"; children: React.ReactNode }) {
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setInApp(/CineboxApp\//.test(navigator.userAgent)), 0);
    return () => window.clearTimeout(t);
  }, []);
  const Icon = variant === "tv" ? Tv : Download;
  return (
    <a
      href={inApp ? EXTERNAL : LOCAL}
      {...(inApp ? {} : { download: true })}
      className={cn(
        "mt-3 flex items-center justify-center gap-3 rounded-full px-6 py-4 text-base font-semibold",
        variant === "android"
          ? "mt-6 bg-gradient-to-r from-gold-300 to-gold-600 text-black"
          : "border border-gold-500/60 text-gold-300 transition hover:bg-gold-500/10",
      )}
    >
      <Icon size={20} /> {children}
    </a>
  );
}
