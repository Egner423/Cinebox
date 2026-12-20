package br.com.cinebox.app;

import android.webkit.JavascriptInterface;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/** Ponte entre o site e os downloads offline do app. */
@CapacitorPlugin(name = "Offline")
public class OfflinePlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        try {
            String id = call.getString("id", "");
            String src = call.getString("src", "");
            if (id.isEmpty() || !src.startsWith("https://")) {
                call.reject("Dados inválidos.");
                return;
            }
            JSONObject existing = OfflineCore.readMeta(getContext(), id);
            if (existing != null && "done".equals(existing.optString("state"))) {
                call.resolve();
                return;
            }
            JSONObject m = existing != null ? existing : new JSONObject();
            m.put("id", id);
            m.put("src", src);
            m.put("title", call.getString("title", ""));
            m.put("subtitle", call.getString("subtitle", ""));
            m.put("poster", call.getString("poster", ""));
            m.put("referer", call.getString("referer", ""));
            m.put("quality", call.getInt("quality", 480));
            m.put("titleId", call.getString("titleId", ""));
            m.put("episodeId", call.getString("episodeId", ""));
            m.put("audioDelayMs", call.getInt("audioDelayMs", 0));
            m.put("state", "queued");
            m.put("error", "");
            if (existing == null) {
                m.put("pct", 0);
                m.put("bytes", 0);
                m.put("createdAt", System.currentTimeMillis());
            }
            long days = call.getInt("days", 7);
            m.put("expiresAt", System.currentTimeMillis() + days * 86400000L);
            OfflineCore.writeMeta(getContext(), id, m);
            OfflineService.start(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("Não foi possível iniciar o download.");
        }
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSObject res = new JSObject();
        res.put("items", OfflineCore.list(getContext()));
        call.resolve(res);
    }

    @PluginMethod
    public void playUrl(PluginCall call) {
        JSObject res = new JSObject();
        try {
            String u = OfflineServer.get(getContext()).playUrl(call.getString("id", ""));
            res.put("url", u == null ? "" : u);
        } catch (Exception e) {
            res.put("url", "");
        }
        call.resolve(res);
    }

    @PluginMethod
    public void remove(PluginCall call) {
        OfflineCore.remove(getContext(), call.getString("id", ""));
        call.resolve();
    }

    @PluginMethod
    public void clearAll(PluginCall call) {
        OfflineCore.clearAll(getContext());
        call.resolve();
    }

    /** Abre o player offline (página local do app). */
    @PluginMethod
    public void openPlayer(PluginCall call) {
        final String id = call.getString("id", "");
        final String back = call.getString("back", "");
        getActivity().runOnUiThread(() -> {
            try {
                String url = "file:///android_asset/public/offline.html?play=" + java.net.URLEncoder.encode(id, "UTF-8")
                        + "&back=" + java.net.URLEncoder.encode(back, "UTF-8");
                getBridge().getWebView().loadUrl(url);
            } catch (Exception ignored) {
            }
        });
        call.resolve();
    }

    /** Interface usada pela página offline local (sem o Capacitor). */
    public static class Js {
        private final android.content.Context c;

        public Js(android.content.Context c) {
            this.c = c;
        }

        @JavascriptInterface
        public String list() {
            return OfflineCore.list(c).toString();
        }

        @JavascriptInterface
        public String playUrl(String id) {
            try {
                String u = OfflineServer.get(c).playUrl(id);
                return u == null ? "" : u;
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void remove(String id) {
            OfflineCore.remove(c, id);
        }
    }
}
