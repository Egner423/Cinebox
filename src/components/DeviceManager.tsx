"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Smartphone } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { deviceName, getDeviceKey, markRegistered } from "@/lib/device";
import { formatDateTime } from "@/lib/premium";

type Dev = { id: string; name: string; device_key: string; last_seen: string };

export function DeviceManager({ next, forced }: { next: string; forced: boolean }) {
  const router = useRouter();
  const [devices, setDevices] = useState<Dev[] | null>(null);
  const [mine, setMine] = useState("");
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Tenta registrar este aparelho; se couber, segue para onde a pessoa queria ir.
  const tryRegister = useCallback(async () => {
    const sb = getBrowserClient();
    const key = getDeviceKey();
    setMine(key);
    const { data: res, error: e } = await sb.rpc("register_device", { p_device_key: key, p_name: deviceName() });
    if (e || !res) {
      setError("Não foi possível verificar os aparelhos agora. Tente de novo.");
      return false;
    }
    if (res.ok) {
      const { data: s } = await sb.auth.getSession();
      if (s.session) markRegistered(s.session.user.id);
      return true;
    }
    setFull(true);
    const { data } = await sb.from("user_devices").select("id, name, device_key, last_seen").order("last_seen", { ascending: false });
    setDevices(data ?? []);
    return false;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const ok = await tryRegister();
      if (cancelled) return;
      if (ok && forced) {
        router.replace(next);
        return;
      }
      // Aberta pelo Perfil (ou sem vaga): mostra a lista de aparelhos.
      const sb = getBrowserClient();
      const { data } = await sb.from("user_devices").select("id, name, device_key, last_seen").order("last_seen", { ascending: false });
      if (!cancelled) setDevices(data ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [next, forced, router, tryRegister]);

  async function remove(d: Dev) {
    setBusy(d.id);
    setError(null);
    const sb = getBrowserClient();
    const { error: e } = await sb.rpc("remove_device", { p_device_id: d.id });
    if (e) {
      setError("Não foi possível remover. Tente de novo.");
      setBusy(null);
      return;
    }
    const ok = await tryRegister();
    setBusy(null);
    if (ok && forced) {
      router.replace(next);
      return;
    }
    if (ok) setFull(false);
    const { data } = await sb.from("user_devices").select("id, name, device_key, last_seen").order("last_seen", { ascending: false });
    setDevices(data ?? []);
  }

  if (!devices && !error) {
    return (
      <p className="flex items-center justify-center gap-2 text-sm text-zinc-400">
        <Loader2 size={16} className="animate-spin" /> Verificando aparelhos…
      </p>
    );
  }

  return (
    <div>
      {full && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          Sua conta já está em 2 aparelhos, que é o limite. Para usar este aparelho, remova um dos abaixo.
        </p>
      )}
      <ul className="mt-4 space-y-3">
        {(devices ?? []).map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-ink-900 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <Smartphone size={20} className="shrink-0 text-gold-400" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {d.name}
                  {d.device_key === mine && <span className="ml-2 text-xs font-normal text-emerald-300">(este aparelho)</span>}
                </p>
                <p className="text-xs text-zinc-500">Último uso: {formatDateTime(d.last_seen)}</p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void remove(d)}
              className="shrink-0 rounded-full border border-red-400/40 px-4 py-2 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
            >
              {busy === d.id ? "Removendo…" : "Remover"}
            </button>
          </li>
        ))}
      </ul>
      {devices && devices.length === 0 && <p className="mt-4 text-sm text-zinc-500">Nenhum aparelho registrado.</p>}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
