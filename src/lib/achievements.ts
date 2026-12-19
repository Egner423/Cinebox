import { Award, Clapperboard, Crown, Film, Flame, Medal, Palette, Sparkles, Star, Swords, Trophy, Tv, type LucideIcon } from "lucide-react";

export type Stats = { xp: number; watched: number; movies: number; episodes: number; animes: number; level: number; premium: boolean; customAvatar: boolean; ranking: boolean };

export type Achievement = { id: string; title: string; hint: string; icon: LucideIcon; ok: (s: Stats) => boolean };

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first", title: "Primeira sessão", hint: "Marque ou assista 1 título.", icon: Clapperboard, ok: (s) => s.watched >= 1 },
  { id: "w10", title: "Cinéfilo", hint: "10 títulos ou episódios assistidos.", icon: Film, ok: (s) => s.watched >= 10 },
  { id: "w50", title: "Maratonista", hint: "50 assistidos.", icon: Flame, ok: (s) => s.watched >= 50 },
  { id: "w100", title: "Lenda das telas", hint: "100 assistidos.", icon: Trophy, ok: (s) => s.watched >= 100 },
  { id: "m10", title: "Rato de cinema", hint: "10 filmes assistidos.", icon: Star, ok: (s) => s.movies >= 10 },
  { id: "e25", title: "Viciado em séries", hint: "25 episódios assistidos.", icon: Tv, ok: (s) => s.episodes >= 25 },
  { id: "a3", title: "Fã de animes", hint: "Assista 3 animes diferentes.", icon: Swords, ok: (s) => s.animes >= 3 },
  { id: "l5", title: "Nível 5", hint: "Chegue ao nível 5 (1000 XP).", icon: Medal, ok: (s) => s.level >= 5 },
  { id: "l10", title: "Nível 10", hint: "Chegue ao nível 10 (4500 XP).", icon: Award, ok: (s) => s.level >= 10 },
  { id: "prem", title: "Membro Premium", hint: "Tenha o Premium ativo.", icon: Crown, ok: (s) => s.premium },
  { id: "face", title: "Com a sua cara", hint: "Escolha um avatar.", icon: Palette, ok: (s) => s.customAvatar },
  { id: "rank", title: "Competidor", hint: "Entre no ranking semanal.", icon: Sparkles, ok: (s) => s.ranking },
];
