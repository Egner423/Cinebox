"use client";

import { VideoPickButton } from "@/components/admin/VideoPickButton";
import type { PickedVideo } from "@/lib/nativeUpload";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { VideoUploader } from "@/components/admin/VideoUploader";
import { useUploadQueue } from "@/components/admin/UploadQueue";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { Card, Field, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { ensureCategories, saveTitle, syncSeriesFromTmdb, type TitleInput } from "@/app/admin/actions";
import { slugify } from "@/lib/utils";

type Cat = { id: string; name: string };
type Hit = { id: number; title: string; year: string | null; poster: string | null; kind: "movie" | "series" };

export type TitleFormInitial = Omit<TitleInput, "release_year" | "duration_minutes"> & {
  release_year: number | null;
  duration_minutes: number | null;
};

export function TitleForm({
  initial,
  categories,
  isNew,
  tmdbEnabled,
  bunnyEnabled,
}: {
  initial: TitleFormInitial;
  categories: Cat[];
  isNew: boolean;
  tmdbEnabled: boolean;
  bunnyEnabled: boolean;
}) {
  const router = useRouter();
  const queue = useUploadQueue();
  const [pending, start] = useTransition();
  const [f, setF] = useState({
    ...initial,
    release_year: initial.release_year?.toString() ?? "",
    duration_minutes: initial.duration_minutes?.toString() ?? "",
  });
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [searching, setSearching] = useState(false);
  const [tmdbMsg, setTmdbMsg] = useState<string | null>(null);
  // Gêneros do TMDB que ainda não são categoria: são criados ao salvar e ficam na lista até você remover.
  const [newGenres, setNewGenres] = useState<string[]>([]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  async function searchTmdb() {
    setTmdbMsg(null);
    setSearching(true);
    try {
      // Procura séries e filmes juntos (séries primeiro); ao escolher, o tipo é ajustado sozinho.
      const kinds: Array<"series" | "movie"> = ["series", "movie"];
      const all: Hit[] = [];
      for (const k of kinds) {
        const res = await fetch(`/api/admin/tmdb?kind=${k}&q=${encodeURIComponent(q)}`);
        const j = await res.json();
        if (!res.ok) throw new Error(j.error ?? "Falha na busca.");
        all.push(...(j.results as Omit<Hit, "kind">[]).map((r) => ({ ...r, kind: k })));
      }
      setHits(all);
      if (all.length === 0) setTmdbMsg("Nada encontrado.");
    } catch (e) {
      setTmdbMsg(e instanceof Error ? e.message : "Falha na busca.");
    } finally {
      setSearching(false);
    }
  }

  async function importTmdb(id: number, kind: "movie" | "series") {
    setTmdbMsg(null);
    try {
      const res = await fetch(`/api/admin/tmdb?kind=${kind}&id=${id}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Falha ao importar.");
      const genreIds = categories
        .filter((c) => (j.genres as string[]).some((g) => g.toLowerCase() === c.name.toLowerCase()))
        .map((c) => c.id);
      setNewGenres((j.genres as string[]).filter((g) => !categories.some((c) => c.name.toLowerCase() === g.toLowerCase())));
      setF((s) => ({
        ...s,
        kind: isNew ? kind : s.kind,
        is_anime: isNew ? s.is_anime || Boolean(j.is_anime) : s.is_anime,
        title: j.title || s.title,
        slug: slugTouched ? s.slug : slugify(j.title || s.title),
        synopsis: j.synopsis || s.synopsis,
        release_year: j.release_year?.toString() ?? s.release_year,
        duration_minutes: j.duration_minutes?.toString() ?? s.duration_minutes,
        tmdb_id: j.tmdb_id,
        tmdb_poster_path: j.poster,
        tmdb_backdrop_path: j.backdrop,
        category_ids: Array.from(new Set([...s.category_ids, ...genreIds])),
      }));
      setHits([]);
      setTmdbMsg((isNew && j.is_anime ? "Detectado como anime: vai para a aba Animes. " : "") + (isNew && kind === "series" ? "Ao salvar, todas as temporadas e episódios também são importados. " : "") + "Dados importados. Revise e salve. As categorias do TMDB que ainda não existem são criadas ao salvar (você pode removê-las depois em Categorias).");
    } catch (e) {
      setTmdbMsg(e instanceof Error ? e.message : "Falha ao importar.");
    }
  }

  // Cria as categorias que faltam e devolve os dados do formulário já com elas.
  async function withNewCategories() {
    if (newGenres.length === 0) return f;
    const ids = await ensureCategories(newGenres);
    const next = { ...f, category_ids: Array.from(new Set([...f.category_ids, ...ids])) };
    setF(next);
    setNewGenres([]);
    return next;
  }

  // Salva o título (rascunho, se for novo) e envia o vídeo em segundo plano: dá para cadastrar o próximo filme enquanto sobe.
  function sendInBackground(items: PickedVideo[]) {
    const file = items[0];
    if (!file) return;
    if (!f.title.trim()) {
      setMsg({ ok: false, text: "Preencha o título antes de enviar o vídeo." });
      return;
    }
    setMsg(null);
    start(async () => {
      const data = await withNewCategories();
      const res = await saveTitle({ ...data, is_published: isNew ? false : data.is_published, video_url: isNew ? "" : data.video_url });
      if (!res.ok) {
        setMsg({ ok: false, text: res.error });
        return;
      }
      queue.enqueue(file, f.title.trim(), { kind: "movie", id: f.id }, `/admin/titulos/${f.id}`);
      if (isNew) router.push(`/admin/titulos/novo?n=${Date.now()}`);
      else {
        setMsg({ ok: true, text: "Salvo. O vídeo está sendo enviado em segundo plano." });
        router.refresh();
      }
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const data = await withNewCategories();
      const res = await saveTitle(data);
      if (res.ok) {
        let extra = "";
        if (isNew && f.kind === "series" && f.tmdb_id) {
          const r = await syncSeriesFromTmdb(f.id);
          extra = r.ok
            ? ` Importadas ${r.seasonsAdded} temporada(s) e ${r.episodesAdded} episódio(s).`
            : ` Não consegui importar as temporadas agora (${r.error}) — use o botão "Completar temporadas e episódios com o TMDB" na edição.`;
        }
        setMsg({ ok: true, text: (res.message ?? "Salvo.") + extra });
        if (isNew) router.replace(`/admin/titulos/${f.id}`);
        else router.refresh();
      } else setMsg({ ok: false, text: res.error });
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {tmdbEnabled && (
        <Card>
          <p className="mb-2 text-sm font-semibold text-gold-300">Buscar no TMDB (opcional)</p>
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome do filme, série ou anime" className={inputCls} />
            <button type="button" onClick={searchTmdb} disabled={searching || q.trim().length < 2} className={btnGhost}>
              {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Buscar
            </button>
          </div>
          {hits.length > 0 && (
            <ul className="mt-3 divide-y divide-white/5 rounded-xl border border-white/10">
              {hits.map((h) => (
                <li key={`${h.kind}-${h.id}`}>
                  <button type="button" onClick={() => importTmdb(h.id, h.kind)} className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-white/5">
                    <span>
                      {h.title}
                      <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300">{h.kind === "series" ? "Série" : "Filme"}</span>
                    </span>
                    <span className="text-zinc-500">{h.year ?? "—"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {tmdbMsg && <p className="mt-2 text-xs text-zinc-400">{tmdbMsg}</p>}
          <p className="mt-2 text-xs text-zinc-600">Dados e imagens vêm do TMDB. Vídeos nunca vêm de lá.</p>
        </Card>
      )}

      <Card className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo">
            <select
              value={f.is_anime ? "anime" : f.kind}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "anime") setF((s) => ({ ...s, is_anime: true, kind: isNew ? "series" : s.kind }));
                else setF((s) => ({ ...s, is_anime: false, kind: isNew ? (v as "movie" | "series") : s.kind }));
                setHits([]);
              }}
              className={inputCls}
            >
              {/* Título já salvo: não troca filme por série (os episódios dependem disso), só liga/desliga o anime. */}
              {(isNew || f.kind === "movie") && <option value="movie">Filme</option>}
              {(isNew || f.kind === "series") && <option value="series">Série</option>}
              <option value="anime">Anime</option>
            </select>
          </Field>
          <Field label="Ano">
            <input inputMode="numeric" value={f.release_year} onChange={(e) => set("release_year", e.target.value)} className={inputCls} placeholder="2024" />
          </Field>
        </div>
        <Field label="Título *">
          <input
            required
            maxLength={200}
            value={f.title}
            onChange={(e) => {
              set("title", e.target.value);
              if (!slugTouched) set("slug", slugify(e.target.value));
            }}
            className={inputCls}
          />
        </Field>
        <Field label="Endereço (slug)" hint="Usado no link: /titulo/seu-slug">
          <input
            value={f.slug}
            onChange={(e) => {
              setSlugTouched(true);
              set("slug", slugify(e.target.value));
            }}
            className={inputCls}
          />
        </Field>
        <Field label="Sinopse">
          <textarea rows={5} maxLength={5000} value={f.synopsis} onChange={(e) => set("synopsis", e.target.value)} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duração (minutos)">
            <input inputMode="numeric" value={f.duration_minutes} onChange={(e) => set("duration_minutes", e.target.value)} className={inputCls} />
          </Field>
          <Field label="Classificação">
            <input value={f.age_rating} onChange={(e) => set("age_rating", e.target.value)} placeholder="14" maxLength={10} className={inputCls} />
          </Field>
        </div>
      </Card>

      <Card>
        <p className="mb-2 text-sm text-zinc-400">Categorias</p>
        {newGenres.length > 0 && (
          <p className="mb-2 rounded-lg border border-gold-500/30 bg-gold-500/10 px-3 py-2 text-xs text-gold-300">
            Categorias novas do TMDB, criadas ao salvar: {newGenres.join(", ")}.
          </p>
        )}
        {categories.length === 0 ? (
          <p className="text-sm text-zinc-500">Ainda não há categorias. Crie em “Categorias”.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const on = f.category_ids.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set("category_ids", on ? f.category_ids.filter((x) => x !== c.id) : [...f.category_ids, c.id])}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition active:scale-95 ${on ? "border-gold-500 bg-gold-500/15 text-gold-300" : "border-white/10 bg-white/5 text-zinc-300"}`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="grid gap-5 sm:grid-cols-2">
        <ImageUploader
          label="Capa (vertical)"
          bucket="posters"
          objectId={f.id}
          value={f.poster_path}
          fallbackUrl={f.tmdb_poster_path ? `https://image.tmdb.org/t/p/w500${f.tmdb_poster_path}` : null}
          onChange={(p) => set("poster_path", p)}
          maxW={800}
          maxH={1200}
          aspectClass="aspect-[2/3] max-w-[220px]"
          hint="Proporção 2:3. A imagem é reduzida e guardada na nuvem."
        />
        <ImageUploader
          label="Banner (horizontal)"
          bucket="banners"
          objectId={f.id}
          value={f.banner_path}
          fallbackUrl={f.tmdb_backdrop_path ? `https://image.tmdb.org/t/p/w780${f.tmdb_backdrop_path}` : null}
          onChange={(p) => set("banner_path", p)}
          maxW={1920}
          maxH={1080}
          aspectClass="aspect-video"
          hint="Proporção 16:9, usado no destaque da página inicial."
        />
      </Card>

      {f.kind === "movie" ? (
        <Card className="space-y-3">
          <p className="text-sm font-semibold text-gold-300">Vídeo do filme</p>
          <p className="text-xs text-zinc-500">
            Use apenas vídeos que você tem autorização para distribuir. Cole o link direto (https) de um arquivo MP4 ou de uma lista HLS (.m3u8) hospedada no seu serviço de vídeo.
          </p>
          <VideoUploader
            enabled={bunnyEnabled}
            titleHint={f.title}
            onUploaded={(url) => setF((s) => ({ ...s, video_url: url, video_format: "hls" }))}
          />
          {bunnyEnabled && (
            <div className="rounded-xl border border-gold-500/30 bg-gold-500/5 p-3">
              <VideoPickButton
                disabled={pending}
                onPicked={sendInBackground}
                className="rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-5 py-2.5 text-sm font-semibold text-black disabled:opacity-60"
              >
                Enviar em segundo plano e salvar
              </VideoPickButton>
              <p className="mt-2 text-xs text-zinc-400">
                Salva o título como rascunho, envia o vídeo para a Bunny sem você esperar e liga o vídeo sozinho. Depois é só publicar. No app do celular o envio continua mesmo com o app fechado; no navegador, não feche até terminar.
              </p>
            </div>
          )}
          <Field label="Link do vídeo (https)">
            <input type="url" value={f.video_url} onChange={(e) => set("video_url", e.target.value)} placeholder="https://…" className={inputCls} />
          </Field>
          <Field label="Formato">
            <select value={f.video_format} onChange={(e) => set("video_format", e.target.value as "mp4" | "hls")} className={inputCls}>
              <option value="mp4">MP4</option>
              <option value="hls">HLS (.m3u8)</option>
            </select>
          </Field>
        </Card>
      ) : (
        !isNew && <p className="text-sm text-zinc-500">Os vídeos das séries são cadastrados por episódio, na tela “Episódios”.</p>
      )}

      <Card className="space-y-3">
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.is_published} onChange={(e) => set("is_published", e.target.checked)} className="size-5 accent-[#d4af37]" />
          Publicado (visível para os usuários)
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.is_featured} onChange={(e) => set("is_featured", e.target.checked)} className="size-5 accent-[#d4af37]" />
          Destaque na página inicial
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.is_anime} onChange={(e) => set("is_anime", e.target.checked)} className="size-5 accent-[#d4af37]" />
          É um anime (aparece na aba Animes)
        </label>
      </Card>

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`rounded-lg border px-3 py-2 text-sm ${msg.ok ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-red-500/30 bg-red-500/10 text-red-300"}`}>
          {msg.text}
        </p>
      )}
      <div className="sticky bottom-16 z-10 flex gap-2 sm:static">
        <button disabled={pending} className={btnGold + " flex-1 sm:flex-none"}>
          {pending && <Loader2 size={16} className="animate-spin" />} Salvar
        </button>
      </div>
    </form>
  );
}
