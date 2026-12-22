"use client";

import { useEffect, useState } from "react";
import { Download, Tv } from "lucide-react";
import { cn } from "@/lib/utils";

import { apkUrlForApp } from "@/lib/apk";

const LOCAL = "/CINEBOX.apk";

export function ApkButton({ variant, children }: { variant: "android" | "tv"; children: React.ReactNode }) {
  const [inApp, setInApp] = useState(false);
  const [appUrl, setAppUrl] = useState(LOCAL);
  useEffect(() => {
    const t = window.setTimeout(() => {
      setInApp(/CineboxApp\//.test(navigator.userAgent));
      setAppUrl(apkUrlForApp(navigator.userAgent));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);
  const Icon = variant === "tv" ? Tv : Download;
  return (
    <a
      href={inApp ? appUrl : LOCAL}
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
