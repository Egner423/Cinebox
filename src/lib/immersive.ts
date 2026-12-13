/**
 * Modo cinema do player: horizontal + tela inteira.
 * - No app Android (Capacitor): usa o plugin nativo "Immersive" (gira a tela e esconde as barras do sistema).
 * - No navegador: usa a API de tela cheia + trava de orientação. Navegadores só permitem isso depois de um toque
 *   do usuário; se recusarem, devolvemos "blocked" e o player pede um toque (uma única vez).
 */
type CapacitorLike = {
  isNativePlatform?: () => boolean;
  nativePromise?: (plugin: string, method: string, options?: object) => Promise<unknown>;
};
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

function cap(): CapacitorLike | undefined {
  return (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
}

export function hasNativeImmersive() {
  const c = cap();
  return Boolean(c?.isNativePlatform?.() && typeof c.nativePromise === "function");
}

export async function enterCinemaMode(el: HTMLElement | null): Promise<"native" | "web" | "blocked"> {
  if (hasNativeImmersive()) {
    try {
      await cap()!.nativePromise!("Immersive", "enter", {});
      return "native";
    } catch {
      /* cai para o modo web */
    }
  }
  if (!el) return "blocked";
  try {
    if (!document.fullscreenElement) await el.requestFullscreen({ navigationUI: "hide" });
    await (screen.orientation as LockableOrientation | undefined)?.lock?.("landscape").catch(() => {});
    return "web";
  } catch {
    return "blocked";
  }
}

export async function exitCinemaMode() {
  if (hasNativeImmersive()) {
    try {
      await cap()!.nativePromise!("Immersive", "exit", {});
    } catch {
      /* ignora */
    }
    return;
  }
  try {
    (screen.orientation as LockableOrientation | undefined)?.unlock?.();
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    /* ignora */
  }
}
