package br.com.cinebox.app;

import android.app.UiModeManager;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private long lastBackAt = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmersivePlugin.class);
        registerPlugin(NetworkInfoPlugin.class);
        registerPlugin(NewTitlesPlugin.class);
        registerPlugin(BgUploadPlugin.class);
        registerPlugin(CastPlugin.class);
        super.onCreate(savedInstanceState);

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
