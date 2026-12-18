/** Identificação do aparelho: uma chave aleatória guardada no próprio aparelho (sem dados pessoais). */
const KEY = "cinebox:device";
export const DEVICE_COOKIE = "cinebox_device";

function randomKey() {
  return crypto.randomUUID();
}

export function getDeviceKey(): string {
  let key: string | null = null;
  try {
    key = localStorage.getItem(KEY);
    if (!key || !/^[A-Za-z0-9-]{16,64}$/.test(key)) {
      key = randomKey();
      localStorage.setItem(KEY, key);
    }
  } catch {
    // Sem armazenamento: usa uma chave só desta sessão (o aparelho pode contar de novo ao reabrir).
    key = (window as unknown as { __cbKey?: string }).__cbKey ?? randomKey();
    (window as unknown as { __cbKey?: string }).__cbKey = key;
  }
  // O servidor confere este cookie ao abrir um filme.
  document.cookie = `${DEVICE_COOKIE}=${key}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  return key;
}

export function deviceName(): string {
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  const ua = navigator.userAgent;
  const so = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/i.test(ua)
      ? "iPhone/iPad"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/i.test(ua)
          ? "Mac"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Aparelho";
  if (document.documentElement.hasAttribute("data-tv")) return w.Capacitor?.isNativePlatform?.() ? "App CINEBOX · TV" : "Navegador · TV";
  if (w.Capacitor?.isNativePlatform?.()) return `App CINEBOX · ${so}`;
  const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  return `${so} · ${nav}`;
}

/** Lembra, neste aparelho, que ele já foi aceito na conta (para perceber quando for removido). */
const REG_KEY = "cinebox:devreg";
export function markRegistered(userId: string) {
  try {
    localStorage.setItem(REG_KEY, userId);
  } catch {
    /* sem armazenamento: sem essa checagem */
  }
}
export function wasRegistered(userId: string): boolean {
  try {
    return localStorage.getItem(REG_KEY) === userId;
  } catch {
    return false;
  }
}
export function clearRegistered() {
  try {
    localStorage.removeItem(REG_KEY);
  } catch {
    /* ignora */
  }
}
