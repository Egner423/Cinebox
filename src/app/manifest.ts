import type { MetadataRoute } from "next";

// Permite "Adicionar à tela inicial" no Android (o site vira um app instalável).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CINEBOX",
    short_name: "CINEBOX",
    description: "Filmes e séries.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#050505",
    theme_color: "#050505",
    lang: "pt-BR",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
