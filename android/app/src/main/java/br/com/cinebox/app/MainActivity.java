package br.com.cinebox.app;

import android.app.UiModeManager;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;

public class MainActivity extends BridgeActivity {
    private long lastBackAt = 0;
    private final Handler flushHandler = new Handler(Looper.getMainLooper());
    private final Runnable flushTask = new Runnable() {
        @Override
        public void run() {
            flushCookies();
            flushHandler.postDelayed(this, 5000);
        }
    };

    /** Grava o login (cookies) no disco na hora, para não perder a sessão se o app for fechado. */
    private void flushCookies() {
        try {
            CookieManager.getInstance().flush();
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        flushHandler.removeCallbacks(flushTask);
        flushHandler.postDelayed(flushTask, 2000);
    }

    @Override
    public void onPause() {
        flushHandler.removeCallbacks(flushTask);
        flushCookies();
        super.onPause();
    }

    @Override
    public void onStop() {
        flushCookies();
        super.onStop();
    }

    @Override
    public void onDestroy() {
        flushCookies();
        super.onDestroy();
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmersivePlugin.class);
        registerPlugin(NetworkInfoPlugin.class);
        registerPlugin(NewTitlesPlugin.class);
        registerPlugin(BgUploadPlugin.class);
        registerPlugin(CastPlugin.class);
        registerPlugin(OfflinePlugin.class);
        super.onCreate(savedInstanceState);

        // Downloads offline: página local que toca os vídeos baixados (também aparece quando não há internet).
        if (getBridge() != null) {
            final WebView ow = getBridge().getWebView();
            ow.addJavascriptInterface(new OfflinePlugin.Js(getApplicationContext()), "CBOffline");
            // Downloads de arquivos (ex.: o APK): entrega ao navegador do celular, que sabe baixar.
            ow.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
                try {
                    startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) {
                }
            });
            getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
                @Override
                public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                    super.onReceivedError(view, request, error);
                    if (request.isForMainFrame() && request.getUrl().getScheme() != null && request.getUrl().getScheme().startsWith("http")) {
                        String origin = request.getUrl().getScheme() + "://" + request.getUrl().getHost() + "/";
                        view.loadUrl("file:///android_asset/public/offline.html?back=" + Uri.encode(origin));
                    }
                }
            });
        }

        // Botão voltar: volta uma tela; na tela inicial pede para tocar de novo para sair (não fecha por engano).
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) {
                    finish();
                    return;
                }
                String url = wv.getUrl();
                String path = "/";
                try {
                    if (url != null) {
                        String p = Uri.parse(url).getPath();
                        if (p != null && p.length() > 0) path = p;
                    }
                } catch (Exception ignored) {
                }
                boolean atHome = path.equals("/");
                if (!atHome && wv.canGoBack()) {
                    wv.goBack();
                    return;
                }
                long now = System.currentTimeMillis();
                if (now - lastBackAt < 2000) {
                    finish();
                } else {
                    lastBackAt = now;
                    Toast.makeText(MainActivity.this, "Toque de novo para sair", Toast.LENGTH_SHORT).show();
                }
            }
        });

        // Na TV o site recebe a marca "CineboxTV" e troca para o layout de TV. No celular nada muda.
        if (isTelevision() && getBridge() != null) {
            final WebView webView = getBridge().getWebView();
            WebSettings settings = webView.getSettings();
            String ua = settings.getUserAgentString();
            if (ua != null && !ua.contains("CineboxTV")) {
                settings.setUserAgentString(ua + " CineboxTV");
                webView.post(new Runnable() {
                    @Override
                    public void run() {
                        webView.reload();
                    }
                });
            }
        }
    }

    private boolean isTelevision() {
        UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        if (ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) {
            return true;
        }
        PackageManager pm = getPackageManager();
        return pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
                || pm.hasSystemFeature("amazon.hardware.fire_tv")
                || !pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
    }
}
