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

export function parseAvatar(v: string | null | undefined): { icon: string; color: string } | null {
  if (!v) return null;
  const [icon, color] = v.split("-");
  return AVATAR_ICONS[icon] && AVATAR_COLORS[color] ? { icon, color } : null;
}
