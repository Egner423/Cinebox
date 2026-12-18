import type { Metadata } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { bunnyEnabled } from "@/lib/bunny";
import { TitleForm } from "@/components/admin/TitleForm";
import { PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Novo título" };

export default async function NewTitle() {
  const newId = crypto.randomUUID();
  const sb = await createServerSupabase();
  const { data: categories } = await sb.from("categories").select("id, name").order("sort_order").order("name");
  return (
    <>
      <PageHeader title="Novo título" />
      <TitleForm
        key={newId}
        isNew
        tmdbEnabled={!!process.env.TMDB_ACCESS_TOKEN}
        bunnyEnabled={bunnyEnabled()}
        categories={categories ?? []}
        initial={{
          id: newId,
          kind: "movie",
          title: "",
          slug: "",
          synopsis: "",
          release_year: null,
          duration_minutes: null,
          age_rating: "",
          tmdb_id: null,
          poster_path: null,
          banner_path: null,
          tmdb_poster_path: null,
          tmdb_backdrop_path: null,
          is_published: false,
          is_featured: false,
          is_anime: false,
          category_ids: [],
          video_url: "",
          video_format: "mp4",
        }}
      />
    </>
  );
}
