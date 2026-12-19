/** Personagens originais em SVG (desenhos próprios). viewBox 100x100. */
const SKIN = "#f1c9a5";

function Bg({ a, b, id }: { a: string; b: string; id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id})`} />
    </>
  );
}

const ART: Record<string, (id: string) => React.ReactNode> = {
  pirate: (id) => (
    <>
      <Bg a="#1e3a8a" b="#0b1330" id={id} />
      <path d="M18 84 L82 60 M18 60 L82 84" stroke="#e5e7eb" strokeWidth="6" strokeLinecap="round" />
      <circle cx="50" cy="52" r="24" fill="#f4f4f5" />
      <rect x="38" y="66" width="24" height="14" rx="4" fill="#f4f4f5" />
      <circle cx="41" cy="52" r="6" fill="#111" />
      <circle cx="59" cy="52" r="6" fill="#111" />
      <path d="M50 58 L46 66 L54 66 Z" fill="#111" />
      <path d="M44 74 V80 M50 74 V80 M56 74 V80" stroke="#111" strokeWidth="1.6" />
      <path d="M22 38 Q50 6 78 38 Q50 30 22 38 Z" fill="#111827" />
      <path d="M22 38 Q50 30 78 38" stroke="#e8c266" strokeWidth="3" fill="none" />
      <circle cx="50" cy="26" r="4" fill="#e8c266" />
    </>
  ),
  ninja: (id) => (
    <>
      <Bg a="#991b1b" b="#2a0a0a" id={id} />
      <circle cx="50" cy="52" r="28" fill="#111" />
      <rect x="24" y="44" width="52" height="16" rx="8" fill={SKIN} />
      <circle cx="40" cy="52" r="3.5" fill="#111" />
      <circle cx="60" cy="52" r="3.5" fill="#111" />
      <rect x="22" y="34" width="56" height="7" fill="#dc2626" />
      <path d="M76 36 L92 30 M76 39 L90 46" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  samurai: (id) => (
    <>
      <Bg a="#3f3f46" b="#18181b" id={id} />
      <path d="M50 8 L58 30 H42 Z" fill="#e8c266" />
      <path d="M20 44 Q50 8 80 44 L80 52 H20 Z" fill="#7f1d1d" />
      <path d="M20 44 Q50 36 80 44" stroke="#e8c266" strokeWidth="3" fill="none" />
      <path d="M26 52 H74 L68 82 Q50 92 32 82 Z" fill={SKIN} />
      <path d="M26 64 H74 L68 82 Q50 92 32 82 Z" fill="#991b1b" />
      <path d="M36 56 H46 M54 56 H64" stroke="#111" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  agent: (id) => (
    <>
      <Bg a="#52525b" b="#09090b" id={id} />
      <path d="M14 100 Q16 68 50 66 Q84 68 86 100 Z" fill="#111" />
      <path d="M42 68 L50 90 L58 68 Z" fill="#f4f4f5" />
      <path d="M48 72 H52 L54 90 L50 96 L46 90 Z" fill="#7f1d1d" />
      <circle cx="50" cy="44" r="18" fill={SKIN} />
      <path d="M32 40 Q50 18 68 40 Q50 32 32 40 Z" fill="#111" />
      <rect x="35" y="42" width="30" height="8" rx="3" fill="#0b0b0b" />
      <path d="M38 62 H62" stroke="#a8801f" strokeWidth="2" />
    </>
  ),
  wizard: (id) => (
    <>
      <Bg a="#6b21a8" b="#1c0a2e" id={id} />
      <path d="M50 4 L74 46 H26 Z" fill="#4c1d95" />
      <ellipse cx="50" cy="46" rx="32" ry="6" fill="#4c1d95" />
      <circle cx="50" cy="30" r="3" fill="#e8c266" />
      <circle cx="42" cy="38" r="2" fill="#e8c266" />
      <circle cx="58" cy="22" r="2" fill="#e8c266" />
      <circle cx="50" cy="60" r="15" fill={SKIN} />
      <path d="M35 62 Q50 100 65 62 Q50 72 35 62 Z" fill="#e5e7eb" />
      <circle cx="44" cy="58" r="2" fill="#111" />
      <circle cx="56" cy="58" r="2" fill="#111" />
    </>
  ),
  robot: (id) => (
    <>
      <Bg a="#0e7490" b="#0b2a4a" id={id} />
      <path d="M50 14 V28" stroke="#d4d4d8" strokeWidth="3" />
      <circle cx="50" cy="12" r="5" fill="#f87171" />
      <rect x="24" y="28" width="52" height="46" rx="10" fill="#a1a1aa" />
      <rect x="31" y="40" width="38" height="16" rx="6" fill="#0b1330" />
      <circle cx="41" cy="48" r="4.5" fill="#22d3ee" />
      <circle cx="59" cy="48" r="4.5" fill="#22d3ee" />
      <path d="M38 65 H62" stroke="#52525b" strokeWidth="3" strokeLinecap="round" />
      <rect x="40" y="74" width="20" height="10" fill="#71717a" />
    </>
  ),
  astronaut: (id) => (
    <>
      <Bg a="#1e3a8a" b="#05050f" id={id} />
      <circle cx="20" cy="22" r="1.5" fill="#fff" />
      <circle cx="82" cy="16" r="1.5" fill="#fff" />
      <circle cx="86" cy="60" r="1.2" fill="#fff" />
      <circle cx="50" cy="52" r="30" fill="#f4f4f5" />
      <rect x="28" y="38" width="44" height="28" rx="14" fill="#0b1330" />
      <path d="M34 46 Q42 40 50 44" stroke="#60a5fa" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="26" cy="54" r="4" fill="#dc2626" />
    </>
  ),
  vampire: (id) => (
    <>
      <Bg a="#7f1d1d" b="#1a0505" id={id} />
      <path d="M10 100 L26 66 L50 80 L74 66 L90 100 Z" fill="#111" />
      <path d="M26 66 L50 90 L74 66 L68 62 L50 78 L32 62 Z" fill="#b91c1c" />
      <circle cx="50" cy="46" r="20" fill="#e7e5e4" />
      <path d="M30 44 Q34 20 50 22 Q66 20 70 44 Q60 34 50 38 Q40 34 30 44 Z" fill="#111" />
      <circle cx="43" cy="48" r="2.5" fill="#dc2626" />
      <circle cx="57" cy="48" r="2.5" fill="#dc2626" />
      <path d="M42 58 Q50 64 58 58" stroke="#7f1d1d" strokeWidth="2" fill="none" />
      <path d="M45 59 L46 65 L48 60 M52 60 L54 65 L55 59" fill="#fff" stroke="#fff" strokeWidth="1" />
    </>
  ),
  wolf: (id) => (
    <>
      <Bg a="#475569" b="#0f172a" id={id} />
      <path d="M20 14 L38 34 L22 50 Z M80 14 L62 34 L78 50 Z" fill="#6b7280" />
      <path d="M22 50 Q26 24 50 24 Q74 24 78 50 Q80 78 50 90 Q20 78 22 50 Z" fill="#9ca3af" />
      <path d="M36 66 Q50 96 64 66 Q50 72 36 66 Z" fill="#e5e7eb" />
      <ellipse cx="50" cy="70" rx="7" ry="5" fill="#111" />
      <ellipse cx="39" cy="50" rx="5" ry="3.5" fill="#fbbf24" />
      <ellipse cx="61" cy="50" rx="5" ry="3.5" fill="#fbbf24" />
      <circle cx="39" cy="50" r="1.6" fill="#111" />
      <circle cx="61" cy="50" r="1.6" fill="#111" />
    </>
  ),
  dragon: (id) => (
    <>
      <Bg a="#166534" b="#052e16" id={id} />
      <path d="M26 44 L14 14 L40 30 Z M74 44 L86 14 L60 30 Z" fill="#e8c266" />
      <path d="M22 48 Q26 24 50 24 Q74 24 78 48 Q80 80 50 90 Q20 80 22 48 Z" fill="#22c55e" />
      <ellipse cx="50" cy="72" rx="18" ry="13" fill="#16a34a" />
      <circle cx="43" cy="72" r="2.4" fill="#052e16" />
      <circle cx="57" cy="72" r="2.4" fill="#052e16" />
      <path d="M33 46 L45 50 M67 46 L55 50" stroke="#052e16" strokeWidth="3" strokeLinecap="round" />
      <circle cx="39" cy="53" r="3.4" fill="#ef4444" />
      <circle cx="61" cy="53" r="3.4" fill="#ef4444" />
    </>
  ),
  fox: (id) => (
    <>
      <Bg a="#9a3412" b="#431407" id={id} />
      <path d="M18 14 L40 34 L20 54 Z M82 14 L60 34 L80 54 Z" fill="#f97316" />
      <path d="M20 50 Q26 26 50 26 Q74 26 80 50 Q82 80 50 90 Q18 80 20 50 Z" fill="#f97316" />
      <path d="M20 58 Q40 62 50 90 Q60 62 80 58 Q76 84 50 92 Q24 84 20 58 Z" fill="#fff7ed" />
      <circle cx="40" cy="52" r="3" fill="#111" />
      <circle cx="60" cy="52" r="3" fill="#111" />
      <ellipse cx="50" cy="74" rx="4.5" ry="3.5" fill="#111" />
    </>
  ),
  hero: (id) => (
    <>
      <Bg a="#2563eb" b="#0b1330" id={id} />
      <path d="M10 100 L24 62 L50 74 L76 62 L90 100 Z" fill="#dc2626" />
      <circle cx="50" cy="48" r="20" fill={SKIN} />
      <path d="M28 40 Q50 16 72 40 Q50 32 28 40 Z" fill="#451a03" />
      <path d="M30 44 H70 L66 54 Q58 50 50 54 Q42 50 34 54 Z" fill="#1d4ed8" />
      <circle cx="42" cy="48" r="3" fill="#fff" />
      <circle cx="58" cy="48" r="3" fill="#fff" />
      <path d="M43 62 Q50 67 57 62" stroke="#7c2d12" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M50 78 L56 88 L50 96 L44 88 Z" fill="#fbbf24" />
    </>
  ),
};

export function ArtAvatar({ id, className = "" }: { id: string; className?: string }) {
  const draw = ART[id];
  if (!draw) return null;
  const gid = `art-${id}`;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {draw(gid)}
    </svg>
  );
}
