export type OfflineItem = {
  id: string;
  title: string;
  subtitle: string;
  state: "queued" | "downloading" | "done" | "error";
  pct: number;
  bytes: number;
  height: number;
  error: string;
  expiresAt: number;
  titleId: string;
  episodeId: string;
};

type CapacitorLike = {
  isNativePlatform?: () => boolean;
  nativePromise?: (plugin: string, method: string, options?: object) => Promise<unknown>;
};

export const MAX_DOWNLOADS = 10;
export const DOWNLOAD_DAYS = 7;
const QUALITY_KEY = "cb:dlquality";

function cap(): CapacitorLike | null {
  if (typeof window === "undefined") return null;
  const c = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  return c?.isNativePlatform?.() && typeof c.nativePromise === "function" ? c : null;
}

/** true só no app Android que já tem downloads (APK novo). */
export function offlineAvailable() {
  if (!cap()) return false;
  const m = /CineboxApp\/(\d+)/.exec(navigator.userAgent);
  return !!m && Number(m[1]) >= 20 && !/CineboxTV/i.test(navigator.userAgent);
}

async function call<T>(method: string, opts: object = {}): Promise<T> {
  const c = cap();
  if (!c) throw new Error("sem app");
  return (await c.nativePromise!("Offline", method, opts)) as T;
}

export const offlineList = async () => (await call<{ items: OfflineItem[] }>("list")).items;
export const offlineStart = (o: object) => call<void>("start", o);
export const offlineRemove = (id: string) => call<void>("remove", { id });
export const offlineClearAll = () => call<void>("clearAll");
export const offlineOpenPlayer = (id: string) =>
  call<void>("openPlayer", { id, back: `${window.location.origin}/downloads` });

export function getQuality(): 480 | 720 {
  try {
    return localStorage.getItem(QUALITY_KEY) === "720" ? 720 : 480;
  } catch {
    return 480;
  }
}
export function setQuality(q: 480 | 720) {
  try {
    localStorage.setItem(QUALITY_KEY, String(q));
  } catch {
    /* sem armazenamento */
  }
}

export const downloadId = (titleId: string, episodeId: string | null) => (episodeId ?? titleId).replace(/-/g, "");
