"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { AVATAR_COLORS, AVATAR_ICONS, parseAvatar } from "@/lib/avatars";
import { updateAvatar } from "@/app/actions";

export function AvatarPicker({ current, name }: { current: string | null; name: string }) {
  const cur = parseAvatar(current);
  const [icon, setIcon] = useState(cur?.icon ?? "popcorn");
  const [color, setColor] = useState(cur?.color ?? "gold");
  const value = `${icon}-${color}`;

  return (
    <form action={updateAvatar} className="mt-3 space-y-4">
      <input type="hidden" name="avatar" value={value} />
      <div className="flex items-center gap-4">
        <Avatar avatar={value} name={name} />
        <p className="text-sm text-zinc-400">Escolha um ícone e uma cor.</p>
      </div>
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
      <button className="rounded-xl border border-gold-500/50 px-5 py-2.5 text-sm font-semibold text-gold-300 hover:bg-gold-500/10 active:scale-95">
        Salvar avatar
      </button>
    </form>
  );
}
