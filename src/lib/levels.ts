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
