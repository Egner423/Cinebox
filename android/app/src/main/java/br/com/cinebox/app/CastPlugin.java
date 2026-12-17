package br.com.cinebox.app;

import androidx.mediarouter.app.MediaRouteChooserDialog;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.cast.MediaInfo;
import com.google.android.gms.cast.MediaLoadRequestData;
import com.google.android.gms.cast.MediaMetadata;
import com.google.android.gms.cast.MediaSeekOptions;
import com.google.android.gms.cast.MediaStatus;
import com.google.android.gms.cast.framework.CastContext;
import com.google.android.gms.cast.framework.CastSession;
import com.google.android.gms.cast.framework.media.RemoteMediaClient;

/** Transmitir para Chromecast / TVs com Google Cast. O celular só manda o endereço do vídeo; a TV baixa direto. */
@CapacitorPlugin(name = "Cast")
public class CastPlugin extends Plugin {
    private CastContext ctx;

    @Override
    public void load() {
        try {
            ctx = CastContext.getSharedInstance(getContext());
        } catch (Throwable t) {
            ctx = null; // aparelho sem Google Play Services
        }
    }

    private void ui(PluginCall call, Runnable r) {
        if (getActivity() == null) {
            call.reject("Tela indisponível.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                r.run();
            } catch (Throwable t) {
                call.reject("Não foi possível transmitir.");
            }
        });
    }

    private RemoteMediaClient client() {
        if (ctx == null) return null;
        CastSession s = ctx.getSessionManager().getCurrentCastSession();
        return s != null && s.isConnected() ? s.getRemoteMediaClient() : null;
    }

    /** Envia o vídeo para o app Web Video Caster (se não estiver instalado, abre a página dele na Play Store). */
    @PluginMethod
    public void openWebVideoCaster(PluginCall call) {
        String url = call.getString("url", "");
        String title = call.getString("title", "CINEBOX");
        String type = call.getString("contentType", "application/x-mpegURL");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Endereço inválido.");
            return;
        }
        final String pkg = "com.instantbits.cast.webvideo";
        android.content.Context c = getContext();
        android.content.pm.PackageManager pm = c.getPackageManager();
        JSObject o = new JSObject();

        // 1) Tenta entregar o vídeo direto ao app, de vários jeitos (o que ele aceitar).
        java.util.List<android.content.Intent> tries = new java.util.ArrayList<>();
        android.content.Intent a1 = new android.content.Intent(android.content.Intent.ACTION_VIEW);
        a1.setDataAndType(android.net.Uri.parse(url), type);
        tries.add(a1);
        android.content.Intent a2 = new android.content.Intent(android.content.Intent.ACTION_VIEW);
        a2.setDataAndType(android.net.Uri.parse(url), "video/*");
        tries.add(a2);
        android.content.Intent a3 = new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url));
        tries.add(a3);
        android.content.Intent a4 = new android.content.Intent(android.content.Intent.ACTION_SEND);
        a4.setType("text/plain");
        a4.putExtra(android.content.Intent.EXTRA_TEXT, url);
        tries.add(a4);
        for (android.content.Intent i : tries) {
            i.setPackage(pkg);
            i.putExtra("title", title);
            i.putExtra(android.content.Intent.EXTRA_TITLE, title);
            i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                if (i.resolveActivity(pm) != null) {
                    c.startActivity(i);
                    o.put("installed", true);
                    call.resolve(o);
                    return;
                }
            } catch (Exception ignored) {
            }
        }

        // 2) App instalado mas não aceitou o link: copia o endereço e abre o app (é só colar lá).
        android.content.Intent launch = pm.getLaunchIntentForPackage(pkg);
        if (launch != null) {
            try {
                android.content.ClipboardManager cm = (android.content.ClipboardManager) c.getSystemService(android.content.Context.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(android.content.ClipData.newPlainText("CINEBOX", url));
                launch.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(launch);
                o.put("installed", true);
                o.put("copied", true);
                call.resolve(o);
                return;
            } catch (Exception ignored) {
            }
        }

        // 3) Não está instalado: abre a loja.
        o.put("installed", false);
        try {
            android.content.Intent st = new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("market://details?id=" + pkg));
            st.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(st);
        } catch (Exception e2) {
            try {
                android.content.Intent w = new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
                w.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(w);
            } catch (Exception ignored) {
            }
        }
        call.resolve(o);
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject o = new JSObject();
        o.put("available", ctx != null);
        call.resolve(o);
    }

    /** Abre a lista de TVs/Chromecasts da casa. */
    @PluginMethod
    public void chooseDevice(PluginCall call) {
        if (ctx == null) {
            call.reject("Chromecast indisponível neste aparelho.");
            return;
        }
        ui(call, () -> {
            MediaRouteChooserDialog d = new MediaRouteChooserDialog(getActivity());
            d.setRouteSelector(ctx.getMergedSelector());
            d.show();
            call.resolve();
        });
    }

    @PluginMethod
    public void load(PluginCall call) {
        String url = call.getString("url", "");
        String title = call.getString("title", "CINEBOX");
        String type = call.getString("contentType", "application/x-mpegURL");
        Double position = call.getDouble("position", 0.0);
        if (url == null || !url.startsWith("https://")) {
            call.reject("Endereço inválido.");
            return;
        }
        ui(call, () -> {
            RemoteMediaClient rmc = client();
            if (rmc == null) {
                call.reject("Nenhuma TV conectada.");
                return;
            }
            MediaMetadata md = new MediaMetadata(MediaMetadata.MEDIA_TYPE_MOVIE);
            md.putString(MediaMetadata.KEY_TITLE, title);
            MediaInfo info = new MediaInfo.Builder(url)
                    .setStreamType(MediaInfo.STREAM_TYPE_BUFFERED)
                    .setContentType(type)
                    .setMetadata(md)
                    .build();
            MediaLoadRequestData req = new MediaLoadRequestData.Builder()
                    .setMediaInfo(info)
                    .setAutoplay(true)
                    .setCurrentTime((long) ((position == null ? 0 : position) * 1000))
                    .build();
            rmc.load(req);
            call.resolve();
        });
    }

    @PluginMethod
    public void status(PluginCall call) {
        ui(call, () -> {
            JSObject o = new JSObject();
            CastSession s = ctx == null ? null : ctx.getSessionManager().getCurrentCastSession();
            boolean connected = s != null && s.isConnected();
            o.put("connected", connected);
            if (connected) {
                if (s.getCastDevice() != null) o.put("deviceName", s.getCastDevice().getFriendlyName());
                RemoteMediaClient rmc = s.getRemoteMediaClient();
                if (rmc != null) {
                    int st = rmc.getPlayerState();
                    o.put("playing", st == MediaStatus.PLAYER_STATE_PLAYING || st == MediaStatus.PLAYER_STATE_BUFFERING);
                    o.put("idle", st == MediaStatus.PLAYER_STATE_IDLE);
                    o.put("position", rmc.getApproximateStreamPosition() / 1000.0);
                    o.put("duration", Math.max(0, rmc.getStreamDuration()) / 1000.0);
                }
            }
            call.resolve(o);
        });
    }

    @PluginMethod
    public void play(PluginCall call) {
        ui(call, () -> {
            RemoteMediaClient rmc = client();
            if (rmc != null) rmc.play();
            call.resolve();
        });
    }

    @PluginMethod
    public void pause(PluginCall call) {
        ui(call, () -> {
            RemoteMediaClient rmc = client();
            if (rmc != null) rmc.pause();
            call.resolve();
        });
    }

    @PluginMethod
    public void seek(PluginCall call) {
        Double position = call.getDouble("position", 0.0);
        ui(call, () -> {
            RemoteMediaClient rmc = client();
            if (rmc != null) {
                rmc.seek(new MediaSeekOptions.Builder().setPosition((long) ((position == null ? 0 : position) * 1000)).build());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        ui(call, () -> {
            if (ctx != null) ctx.getSessionManager().endCurrentSession(true);
            call.resolve();
        });
    }
}
