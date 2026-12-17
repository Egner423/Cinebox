import { AVATAR_COLORS, AVATAR_ICONS, parseAvatar } from "@/lib/avatars";

export function Avatar({ avatar, name, className = "h-16 w-16 text-2xl", iconSize = 28 }: { avatar?: string | null; name: string; className?: string; iconSize?: number }) {
  const a = parseAvatar(avatar);
  if (a) {
    const Icon = AVATAR_ICONS[a.icon];
    return (
      <span className={`grid shrink-0 place-items-center rounded-full text-white ${className}`} style={{ background: AVATAR_COLORS[a.color] }}>
        <Icon size={iconSize} />
      </span>
    );
  }
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-600 font-display font-bold text-black ${className}`}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
