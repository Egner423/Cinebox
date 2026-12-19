import { Clapperboard, Crown, Flame, Ghost, Heart, Popcorn, Rocket, Skull, Star, Swords, type LucideIcon } from "lucide-react";

export const AVATAR_ICONS: Record<string, LucideIcon> = {
  popcorn: Popcorn,
  clapper: Clapperboard,
  star: Star,
  rocket: Rocket,
  ghost: Ghost,
  flame: Flame,
  heart: Heart,
  swords: Swords,
  skull: Skull,
  crown: Crown,
};

/** Cores em CSS literal (Tailwind 4 não gera variáveis não usadas). */
export const AVATAR_COLORS: Record<string, string> = {
  gold: "linear-gradient(135deg,#e8c266,#a8801f)",
  ruby: "linear-gradient(135deg,#f87171,#991b1b)",
  ocean: "linear-gradient(135deg,#60a5fa,#1e3a8a)",
  forest: "linear-gradient(135deg,#4ade80,#166534)",
  violet: "linear-gradient(135deg,#c084fc,#6b21a8)",
  rose: "linear-gradient(135deg,#f9a8d4,#9d174d)",
  sunset: "linear-gradient(135deg,#fb923c,#9a3412)",
  graphite: "linear-gradient(135deg,#a1a1aa,#27272a)",
};

/** Personagens originais (desenhos próprios, não copiam nenhum personagem existente). */
export const ART_AVATARS: Record<string, string> = {
  pirate: "Pirata",
  ninja: "Ninja",
  samurai: "Samurai",
  agent: "Agente",
  wizard: "Mago",
  robot: "Robô",
  astronaut: "Astronauta",
  vampire: "Vampiro",
  wolf: "Lobo",
  dragon: "Dragão",
  fox: "Raposa",
  hero: "Herói",
};

/** Capas prontas (gradientes). */
export const COVERS: Record<string, { label: string; css: string }> = {
  gold: { label: "Dourado", css: "radial-gradient(circle at 70% 20%,#a8801f 0%,#3a2c08 45%,#050505 100%)" },
  night: { label: "Noite", css: "radial-gradient(circle at 30% 20%,#1e3a8a 0%,#0b1330 50%,#050505 100%)" },
  ruby: { label: "Rubi", css: "radial-gradient(circle at 70% 20%,#991b1b 0%,#2a0a0a 50%,#050505 100%)" },
  forest: { label: "Floresta", css: "radial-gradient(circle at 30% 20%,#166534 0%,#07200f 50%,#050505 100%)" },
  violet: { label: "Violeta", css: "radial-gradient(circle at 70% 20%,#6b21a8 0%,#1c0a2e 50%,#050505 100%)" },
  sunset: { label: "Pôr do sol", css: "linear-gradient(160deg,#9a3412 0%,#4a1d3a 55%,#050505 100%)" },
  ocean: { label: "Oceano", css: "linear-gradient(160deg,#0e7490 0%,#0b2a4a 55%,#050505 100%)" },
  graphite: { label: "Grafite", css: "linear-gradient(160deg,#52525b 0%,#18181b 60%,#050505 100%)" },
};

export type AvatarValue =
  | { kind: "icon"; icon: string; color: string }
  | { kind: "art"; id: string }
  | { kind: "photo"; path: string };

export function parseAvatarValue(v: string | null | undefined): AvatarValue | null {
  if (!v) return null;
  if (v.startsWith("art:")) return ART_AVATARS[v.slice(4)] ? { kind: "art", id: v.slice(4) } : null;
  if (v.startsWith("photo:")) return /^[0-9a-f-]{36}\/avatar-\d{10,14}\.jpg$/.test(v.slice(6)) ? { kind: "photo", path: v.slice(6) } : null;
  const a = parseAvatar(v);
  return a ? { kind: "icon", ...a } : null;
}

export function isValidCover(v: string): boolean {
  if (v.startsWith("grad:")) return !!COVERS[v.slice(5)];
  return /^photo:[0-9a-f-]{36}\/cover-\d{10,14}\.jpg$/.test(v);
}

export function mediaUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/storage/v1/object/public/profile-media/${path}`;
}

export function parseAvatar(v: string | null | undefined): { icon: string; color: string } | null {
  if (!v) return null;
  const [icon, color] = v.split("-");
  return AVATAR_ICONS[icon] && AVATAR_COLORS[color] ? { icon, color } : null;
}
