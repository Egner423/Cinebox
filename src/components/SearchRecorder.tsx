"use client";

import { useEffect } from "react";
import { addSearch } from "@/lib/search-history";

/** Guarda no histórico (deste aparelho) o termo buscado. */
export function SearchRecorder({ q }: { q: string }) {
  useEffect(() => {
    addSearch(q);
  }, [q]);
  return null;
}
