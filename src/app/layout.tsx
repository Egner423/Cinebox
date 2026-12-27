import type { Metadata, Viewport } from "next";
import "@fontsource-variable/outfit";
import "@fontsource-variable/cinzel";
import "./globals.css";
import { MaintenanceBanner } from "@/components/MaintenanceBanner";
import { Header } from "@/components/Header";
import { UploadQueueProvider } from "@/components/admin/UploadQueue";
import { BottomNav } from "@/components/BottomNav";
import { Footer } from "@/components/Footer";
import { PrivateDnsGate } from "@/components/PrivateDnsGate";
import { RecoveryRedirect } from "@/components/RecoveryRedirect";
import { DeviceGate } from "@/components/DeviceGate";
import { PremiumNotice } from "@/components/PremiumNotice";
import { ConnectionCheck } from "@/components/ConnectionCheck";
import { bunnyConfig } from "@/lib/bunny";
import { supabaseUrl } from "@/lib/env";
import { TV_INIT_SCRIPT } from "@/lib/tv";
import { Splash, SPLASH_SCRIPT } from "@/components/Splash";
import { WatchedProvider } from "@/components/WatchedProvider";
import { TvSidebar } from "@/components/TvSidebar";
import { AppLoginGate } from "@/components/AppLoginGate";
import { OfflineSync } from "@/components/OfflineSync";
import { UpdateNotice } from "@/components/UpdateNotice";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "CINEBOX | Filmes e séries", template: "%s | CINEBOX" },
  description: "CINEBOX: sua plataforma de filmes e séries.",
  applicationName: "CINEBOX",
  // iPhone: "Adicionar à Tela de Início" abre o site como app, em tela cheia.
  icons: { apple: "/icons/180" },
  appleWebApp: { capable: true, title: "CINEBOX", statusBarStyle: "black" },
  formatDetection: { telephone: false },
  openGraph: { siteName: "CINEBOX", type: "website", locale: "pt_BR" },
};

export const viewport: Viewport = {
  themeColor: "#050505",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TV_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Splash />
        <UploadQueueProvider>
          <WatchedProvider>
          <MaintenanceBanner />
          <Header />
          <div className="flex-1 pb-20 md:pb-0">{children}</div>
          <Footer />
          <BottomNav />
          <TvSidebar />
          <RecoveryRedirect />
          <DeviceGate />
          <UpdateNotice />
          <OfflineSync />
          <AppLoginGate />
          <PrivateDnsGate />
          <PremiumNotice />
          <ConnectionCheck supabaseOrigin={supabaseUrl()} bunnyHost={bunnyConfig()?.cdnHost ?? null} />
          </WatchedProvider>
        </UploadQueueProvider>
      </body>
    </html>
  );
}
