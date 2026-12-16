import type { CapacitorConfig } from "@capacitor/cli";

/**
 * O app Android é uma casca nativa (WebView) que abre o site do CINEBOX publicado.
 * Defina CAP_SERVER_URL com o endereço https do site no momento do build.
 * Sem isso, o app mostra apenas uma tela de aviso (capacitor-www/index.html).
 */
const serverUrl = process.env.CAP_SERVER_URL;
// Número do build (GitHub Actions): o site lê "CineboxApp/<n>" no identificador do navegador para mostrar a versão.
const appVersion = process.env.CAP_APP_VERSION;

const config: CapacitorConfig = {
  appId: "br.com.cinebox.app",
  appName: "CINEBOX",
  webDir: "capacitor-www",
  backgroundColor: "#050505",
  ...(serverUrl ? { server: { url: serverUrl, cleartext: false } } : {}),
  android: { allowMixedContent: false, ...(appVersion ? { appendUserAgent: `CineboxApp/${appVersion}` } : {}) },
  plugins: {
    SplashScreen: { launchShowDuration: 1500, backgroundColor: "#050505", showSpinner: false },
  },
};

export default config;
