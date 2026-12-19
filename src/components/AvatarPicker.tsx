"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { ArtAvatar } from "@/components/ArtAvatar";
import { PhotoField } from "@/components/PhotoField";
import { ART_AVATARS, AVATAR_COLORS, AVATAR_ICONS, parseAvatarValue } from "@/lib/avatars";
import { updateAvatar } from "@/app/actions";

type Tab = "art" | "icon" | "photo";

export function AvatarPicker({ current, name }: { current: string | null; name: string }) {
  const cur = parseAvatarValue(current);
  const [tab, setTab] = useState<Tab>(cur?.kind === "icon" ? "icon" : cur?.kind === "photo" ? "photo" : "art");
  const [art, setArt] = useState(cur?.kind === "art" ? cur.id : "pirate");
  const [icon, setIcon] = useState(cur?.kind === "icon" ? cur.icon : "popcorn");
  const [color, setColor] = useState(cur?.kind === "icon" ? cur.color : "gold");
  const value = tab === "art" ? `art:${art}` : `${icon}-${color}`;

  return (
    <div className="mt-3 space-y-4">
      <div className="flex gap-2" role="tablist">
        {([["art", "Personagens"], ["icon", "Ícones"], ["photo", "Minha foto"]] as const).map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-full border px-4 py-1.5 text-sm transition ${tab === k ? "border-gold-500 bg-gold-500/15 text-gold-300" : "border-white/10 text-zinc-300"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "photo" ? (
        <PhotoField kind="avatar" name="avatar" action={updateAvatar} label="Escolher foto da galeria" />
      ) : (
        <form action={updateAvatar} className="space-y-4">
          <input type="hidden" name="avatar" value={value} />
          <div className="flex items-center gap-4">
            <Avatar avatar={value} name={name} />
            <p className="text-sm text-zinc-400">{tab === "art" ? "Escolha um personagem." : "Escolha um ícone e uma cor."}</p>
          </div>
          {tab === "art" ? (
            <div className="grid grid-cols-4 gap-3" role="radiogroup" aria-label="Personagem">
              {Object.entries(ART_AVATARS).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={art === k}
                  aria-label={label}
                  onClick={() => setArt(k)}
                  className={`relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition active:scale-95 ${art === k ? "border-gold-400 bg-gold-500/10" : "border-white/10"}`}
                >
                  <span className="block aspect-square w-full overflow-hidden rounded-full">
                    <ArtAvatar id={k} className="h-full w-full" />
                  </span>
                  <span className="text-[11px] text-zinc-400">{label}</span>
                  {art === k && <Check size={14} className="absolute right-1 top-1 rounded-full bg-gold-400 p-0.5 text-black" />}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Ícone">
                {Object.entries(AVATAR_ICONS).map(([k, Icon]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={icon === k}
                    aria-label={k}
                    onClick={() => setIcon(k)}
                    className={`grid h-11 w-11 place-items-center rounded-xl border transition active:scale-95 ${icon === k ? "border-gold-400 bg-gold-500/15 text-gold-300" : "border-white/10 text-zinc-300"}`}
                  >
                    <Icon size={20} />
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor">
                {Object.entries(AVATAR_COLORS).map(([k, bg]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={color === k}
                    aria-label={k}
                    onClick={() => setColor(k)}
                    style={{ background: bg }}
                    className={`grid h-9 w-9 place-items-center rounded-full ring-2 transition active:scale-95 ${color === k ? "ring-gold-300" : "ring-transparent"}`}
                  >
                    {color === k && <Check size={16} className="text-white" />}
                  </button>
                ))}
              </div>
            </>
          )}
          <button className="rounded-xl border border-gold-500/50 px-5 py-2.5 text-sm font-semibold text-gold-300 hover:bg-gold-500/10 active:scale-95">
            Salvar avatar
          </button>
        </form>
      )}
    </div>
  );
}
