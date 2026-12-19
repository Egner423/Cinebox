/** XP para começar o nível L: 50·L·(L−1) → nível 2 = 100, 3 = 300, 5 = 1000, 10 = 4500. */
export function xpForLevel(l: number): number {
  return 50 * l * (l - 1);
}

export function levelInfo(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, base, next, into: xp - base, span: next - base, missing: next - xp, pct: Math.min(100, Math.round(((xp - base) / (next - base)) * 100)) };
}

export type Frame = { name: string; minLevel: number; color: string; glow: string };
export const FRAMES: Frame[] = [
  { name: "Bronze", minLevel: 3, color: "#cd7f32", glow: "rgba(205,127,50,.45)" },
  { name: "Prata", minLevel: 5, color: "#d4d4d8", glow: "rgba(212,212,216,.45)" },
  { name: "Ouro", minLevel: 8, color: "#e8c266", glow: "rgba(232,194,102,.6)" },
  { name: "Diamante", minLevel: 10, color: "#67e8f9", glow: "rgba(103,232,249,.65)" },
];

export function frameFor(level: number) {
  const current = [...FRAMES].reverse().find((f) => level >= f.minLevel) ?? null;
  const next = FRAMES.find((f) => level < f.minLevel) ?? null;
  return { current, next };
}

export function formatWatchTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${String(m % 60).padStart(2, "0")} min`;
}
