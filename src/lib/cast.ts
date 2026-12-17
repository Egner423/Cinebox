"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type CapacitorLike = {
  isNativePlatform?: () => boolean;
  nativePromise?: (plugin: string, method: string, options?: object) => Promise<unknown>;
};
export type CastStatus = { connected: boolean; deviceName?: string; playing?: boolean; idle?: boolean; position?: number; duration?: number };

function call<T>(method: string, opts: object = {}): Promise<T> {
  const c = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  if (!c?.isNativePlatform?.() || typeof c.nativePromise !== "function") return Promise.reject(new Error("sem app"));
  return c.nativePromise("Cast", method, opts) as Promise<T>;
}

/**
 * Chromecast no app Android. `available` só fica true no APK que tem o recurso e em aparelhos com Google Play Services.
 * Fluxo: abrir a lista de TVs → quando conectar, mandar o endereço do vídeo → controlar play/pausa/avanço.
 */
export function useCast(opts: { src: string; format: "mp4" | "hls"; title: string; getPosition: () => number; onStop: (position: number) => void }) {
  const [available, setAvailable] = useState(false);
  const [status, setStatus] = useState<CastStatus>({ connected: false });
  const [waiting, setWaiting] = useState(false); // lista aberta, esperando escolher a TV
  const loaded = useRef(false);
  const optsRef = useRef(opts);
  useEffect(() => {
    optsRef.current = opts;
  });

  useEffect(() => {
    let off = false;
    call<{ available: boolean }>("available")
      .then((r) => !off && setAvailable(Boolean(r.available)))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);

  const poll = useCallback(async () => {
    try {
      const s = await call<CastStatus>("status");
      setStatus(s);
      const o = optsRef.current;
      if (s.connected && !loaded.current) {
        loaded.current = true;
        setWaiting(false);
        await call("load", {
          url: o.src,
          title: o.title,
          contentType: o.format === "hls" ? "application/x-mpegURL" : "video/mp4",
          position: o.getPosition(),
        });
      } else if (!s.connected && loaded.current) {
        // A TV desconectou: volta a tocar no celular de onde parou.
        loaded.current = false;
        o.onStop(status.position ?? 0);
      }
    } catch {
      /* tenta no próximo ciclo */
    }
  }, [status.position]);

  useEffect(() => {
    if (!available || (!waiting && !status.connected)) return;
    const id = window.setInterval(() => void poll(), 1500);
    return () => window.clearInterval(id);
  }, [available, waiting, status.connected, poll]);

  const open = useCallback(async () => {
    setWaiting(true);
    try {
      await call("chooseDevice");
    } catch {
      setWaiting(false);
    }
    // Se a pessoa fechar a lista sem escolher, para de acompanhar depois de um tempo.
    window.setTimeout(() => setWaiting((w) => (loaded.current ? w : false)), 60000);
  }, []);

  const openWvc = useCallback(async () => {
    const o = optsRef.current;
    try {
      const r = await call<{ installed: boolean; copied?: boolean }>("openWebVideoCaster", {
        url: o.src,
        title: o.title,
        contentType: o.format === "hls" ? "application/x-mpegURL" : "video/mp4",
      });
      return r;
    } catch {
      return { installed: false };
    }
  }, []);

  const send = useCallback((method: "play" | "pause" | "seek" | "stop", extra: object = {}) => call(method, extra).catch(() => {}), []);

  return { available, status, casting: status.connected, open, openWvc, send };
}
