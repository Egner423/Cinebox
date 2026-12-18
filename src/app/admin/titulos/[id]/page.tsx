import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { bunnyEnabled } from "@/lib/bunny";
import { TitleForm } from "@/components/admin/TitleForm";
import { PageHeader, btnGhost } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Editar título" };

export default async function EditTitle({ params }: PageProps<"/admin/titulos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sb = await createServerSupabase();
  const [{ data: t }, { data: categories }, { data: tc }, { data: video }] = await Promise.all([
    sb.from("titles").select("*").eq("id", id).maybeSingle(),
    sb.from("categories").select("id, name").order("sort_order").order("name"),
    sb.from("title_categories").select("category_id").eq("title_id", id),
    sb.from("video_sources").select("url, format").eq("title_id", id).maybeSingle(),
  ]);
  if (!t) notFound();

  return (
    <>
      <PageHeader
        title={t.title}
        actions={
          <>
            <Link href={`/titulo/${t.slug}`} className={btnGhost}>
              Ver no site
            </Link>
            {t.kind === "series" && (
              <Link href={`/admin/titulos/${t.id}/episodios`} className={btnGhost}>
                Episódios
              </Link>
            )}
          </>
        }
      />
      <TitleForm
        isNew={false}
        tmdbEnabled={!!process.env.TMDB_ACCESS_TOKEN}
        bunnyEnabled={bunnyEnabled()}
        categories={categories ?? []}
        initial={{
          id: t.id,
          kind: t.kind,
          title: t.title,
          slug: t.slug,
          synopsis: t.synopsis ?? "",
          release_year: t.release_year,
          duration_minutes: t.duration_minutes,
          age_rating: t.age_rating ?? "",
          tmdb_id: t.tmdb_id,
          poster_path: t.poster_path,
          banner_path: t.banner_path,
          tmdb_poster_path: t.tmdb_poster_path,
          tmdb_backdrop_path: t.tmdb_backdrop_path,
          is_published: t.is_published,
          is_featured: t.is_featured,
          is_anime: t.is_anime,
          category_ids: (tc ?? []).map((r) => r.category_id),
          video_url: video?.url ?? "",
          video_format: video?.format ?? "mp4",
        }}
      />
    </>
  );
}
