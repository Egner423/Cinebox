package br.com.cinebox.app;

import android.app.UiModeManager;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmersivePlugin.class);
        registerPlugin(NetworkInfoPlugin.class);
        registerPlugin(NewTitlesPlugin.class);
        super.onCreate(savedInstanceState);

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
