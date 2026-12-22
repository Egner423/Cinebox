export type PickedVideo = { name: string; size: number; file?: File; uri?: string; mime?: string };
export type NativeJobState = { id: string; state: string; pct: number; error: string; note?: string };

type CapacitorLike = {
  isNativePlatform?: () => boolean;
  nativePromise?: (plugin: string, method: string, options?: object) => Promise<unknown>;
};

function cap(): CapacitorLike | null {
  if (typeof window === "undefined") return null;
  const c = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  return c?.isNativePlatform?.() && typeof c.nativePromise === "function" ? c : null;
}

/** true só dentro do app Android que já tem o envio nativo (APK novo). */
export function nativeUploadAvailable() {
  const c = cap();
  if (!c) return false;
  return /CineboxApp\/(\d+)/.test(navigator.userAgent) && Number(/CineboxApp\/(\d+)/.exec(navigator.userAgent)![1]) >= 14;
}

async function call<T>(method: string, opts: object = {}): Promise<T> {
  const c = cap();
  if (!c) throw new Error("sem app");
  return (await c.nativePromise!("BgUpload", method, opts)) as T;
}

export async function pickNativeVideos(multiple: boolean): Promise<PickedVideo[]> {
  const r = await call<{ items: { uri: string; name: string; size: number; mime: string }[] }>("pick", { multiple });
  return r.items.map((i) => ({ name: i.name, size: i.size, uri: i.uri, mime: i.mime }));
}
export const nativeStart = (o: object) => call<void>("start", o);
export const nativeStatus = async () => (await call<{ jobs: NativeJobState[] }>("status")).jobs;
export const nativeRetry = (id: string) => call<void>("retry", { id });
export const nativeRemove = (id: string) => call<void>("remove", { id });
