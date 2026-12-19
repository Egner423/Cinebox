import { AVATAR_COLORS, AVATAR_ICONS, mediaUrl, parseAvatarValue } from "@/lib/avatars";
import { ArtAvatar } from "@/components/ArtAvatar";

/** allowPhoto=false: em listas públicas (ranking) a foto própria não aparece, só avatares prontos. */
export function Avatar({
  avatar,
  name,
  className = "h-16 w-16 text-2xl",
  iconSize = 28,
  allowPhoto = true,
}: {
  avatar?: string | null;
  name: string;
  className?: string;
  iconSize?: number;
  allowPhoto?: boolean;
}) {
  const a = parseAvatarValue(avatar);
  if (a?.kind === "icon") {
    const Icon = AVATAR_ICONS[a.icon];
    return (
      <span className={`grid shrink-0 place-items-center rounded-full text-white ${className}`} style={{ background: AVATAR_COLORS[a.color] }}>
        <Icon size={iconSize} />
      </span>
    );
  }
  if (a?.kind === "art") {
    return (
      <span className={`block shrink-0 overflow-hidden rounded-full ${className}`}>
        <ArtAvatar id={a.id} className="h-full w-full" />
      </span>
    );
  }
  if (a?.kind === "photo" && allowPhoto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={mediaUrl(a.path)} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
    );
  }
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-600 font-display font-bold text-black ${className}`}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
