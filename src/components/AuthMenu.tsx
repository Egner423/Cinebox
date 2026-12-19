"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { Crown, LogOut, PlayCircle, Shield, UserRound } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { Avatar } from "@/components/Avatar";

export function AuthMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const [avatar, setAvatar] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [adminFor, setAdminFor] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sb = getBrowserClient();
    sb.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setReady(true);
    });
    const { data } = sb.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getBrowserClient()
      .from("profiles")
      .select("role, avatar")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setAdminFor(data?.role === "admin" ? userId : null);
        setAvatar(data?.avatar ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  async function signOut() {
    await getBrowserClient().auth.signOut();
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  if (!ready) return <div className="h-9 w-20" aria-hidden />;

  if (!user) {
    return (
      <Link
        href="/entrar"
        className="rounded-full bg-gradient-to-r from-gold-400 to-gold-600 px-4 py-2 text-sm font-semibold text-black transition hover:brightness-110 active:scale-95"
      >
        Entrar
      </Link>
    );
  }

  const isAdmin = adminFor === user.id;
  const name = (user.user_metadata?.display_name as string | undefined) ?? user.email ?? "U";
  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu da conta"
        className="rounded-full ring-2 ring-transparent transition hover:ring-gold-300/60"
      >
        <Avatar avatar={avatar} name={initial} className="h-9 w-9 text-sm" iconSize={18} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 animate-fade-in overflow-hidden rounded-xl border border-white/10 bg-ink-800/95 p-1.5 shadow-2xl backdrop-blur"
        >
          <p className="truncate px-3 py-2 text-xs text-zinc-400">{user.email}</p>
          <MenuLink href="/perfil" icon={<UserRound size={16} />} onClick={() => setOpen(false)}>
            Meu perfil
          </MenuLink>
          <MenuLink href="/continuar" icon={<PlayCircle size={16} />} onClick={() => setOpen(false)}>
            Continuar assistindo
          </MenuLink>
          {!isAdmin && (
            <MenuLink href="/premium" icon={<Crown size={16} />} onClick={() => setOpen(false)}>
              Premium
            </MenuLink>
          )}
          {isAdmin && (
            <MenuLink href="/admin" icon={<Shield size={16} />} onClick={() => setOpen(false)}>
              Painel administrativo
            </MenuLink>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={signOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut size={16} /> Sair
          </button>
        </div>
      )}
    </div>
  );
}

function MenuLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white"
    >
      {icon} {children}
    </Link>
  );
}
