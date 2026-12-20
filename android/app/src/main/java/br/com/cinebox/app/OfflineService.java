package br.com.cinebox.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Baixa vídeos (HLS) em primeiro plano e guarda cada pedaço cifrado na pasta privada do app. */
public class OfflineService extends Service {
    private static final String CHANNEL = "downloads";
    private static final int NOTIF = 7201;
    private static volatile boolean running = false;

    static void start(Context c) {
        Intent i = new Intent(c, OfflineService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) c.startForegroundService(i);
        else c.startService(i);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Downloads", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
        Notification n = note("Preparando download…", 0, true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTIF, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        else startForeground(NOTIF, n);
        synchronized (OfflineService.class) {
            if (!running) {
                running = true;
                new Thread(this::loop, "cinebox-download").start();
            }
        }
        return START_NOT_STICKY;
    }

    private Notification note(String text, int pct, boolean indeterminate) {
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle("CINEBOX · baixando")
                .setContentText(text)
                .setProgress(100, pct, indeterminate)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(pi)
                .build();
    }

    private void update(String text, int pct) {
        try {
            NotificationManagerCompat.from(this).notify(NOTIF, note(text, pct, false));
        } catch (SecurityException ignored) {
        }
    }

    private JSONObject nextQueued() {
        JSONArray all = OfflineCore.list(this);
        for (int i = 0; i < all.length(); i++) {
            JSONObject m = all.optJSONObject(i);
            if (m != null && "queued".equals(m.optString("state"))) return m;
        }
        return null;
    }

    private void loop() {
        try {
            while (true) {
                JSONObject m = nextQueued();
                if (m == null) break;
                String id = m.optString("id");
                OfflineCore.patch(this, id, "state", "downloading");
                try {
                    download(m);
                    if (OfflineCore.readMeta(this, id) == null) continue; // cancelado
                    OfflineCore.patch(this, id, "state", "done");
                    OfflineCore.patch(this, id, "pct", 100);
                } catch (Cancelled e) {
                    // removido pelo usuário
                } catch (Exception e) {
                    String msg = e.getMessage() == null ? "Falha no download." : e.getMessage();
                    if (OfflineCore.readMeta(this, id) != null) {
                        OfflineCore.patch(this, id, "state", "error");
                        OfflineCore.patch(this, id, "error", msg);
                    }
                }
            }
        } finally {
            running = false;
            stopForeground(true);
            stopSelf();
        }
    }

    private static class Cancelled extends Exception {}

    private byte[] fetch(String url, String referer) throws Exception {
        Exception last = null;
        for (int attempt = 0; attempt < 4; attempt++) {
            try {
                HttpURLConnection c = open(url, referer);
                try (InputStream in = c.getInputStream()) {
                    ByteArrayOutputStream b = new ByteArrayOutputStream();
                    byte[] buf = new byte[16384];
                    int r;
                    while ((r = in.read(buf)) > 0) b.write(buf, 0, r);
                    return b.toByteArray();
                }
            } catch (Exception e) {
                last = e;
                Thread.sleep(1500L * (attempt + 1));
            }
        }
        throw new Exception("Sem conexão com o servidor de vídeo.", last);
    }

    private HttpURLConnection open(String url, String referer) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        if (referer != null && !referer.isEmpty()) c.setRequestProperty("Referer", referer);
        c.setRequestProperty("User-Agent", "CINEBOX-App");
        if (c.getResponseCode() != 200) throw new Exception("Servidor respondeu " + c.getResponseCode());
        return c;
    }

    private static String resolve(String base, String rel) throws Exception {
        return new URL(new URL(base), rel).toString();
    }

    private void download(JSONObject m) throws Exception {
        final String id = m.optString("id");
        final String src = m.optString("src");
        final String referer = m.optString("referer");
        final int wanted = m.optInt("quality", 480);
        if (!src.startsWith("https://")) throw new Exception("Endereço do vídeo inválido.");

        String master = new String(fetch(src, referer), StandardCharsets.UTF_8);
        String mediaUrl = src;
        int height = 0;
        if (master.contains("#EXT-X-STREAM-INF")) {
            String[] lines = master.split("\\r?\\n");
            int bestH = -1;
            String bestUrl = null;
            int bestScore = Integer.MAX_VALUE;
            for (int i = 0; i < lines.length; i++) {
                if (!lines[i].startsWith("#EXT-X-STREAM-INF")) continue;
                int h = 0;
                int p = lines[i].indexOf("RESOLUTION=");
                if (p >= 0) {
                    String r = lines[i].substring(p + 11).split("[,\\s]")[0];
                    String[] wh = r.split("x");
                    if (wh.length == 2) {
                        try {
                            h = Integer.parseInt(wh[1]);
                        } catch (Exception ignored) {
                        }
                    }
                }
                String u = null;
                for (int j = i + 1; j < lines.length; j++) {
                    if (!lines[j].isEmpty() && !lines[j].startsWith("#")) {
                        u = lines[j];
                        break;
                    }
                }
                if (u == null) continue;
                // escolhe a maior qualidade que não passe do pedido; se não houver, a menor disponível
                int score = h <= wanted ? (wanted - h) : 100000 + (h - wanted);
                if (score < bestScore) {
                    bestScore = score;
                    bestUrl = u;
                    bestH = h;
                }
            }
            if (bestUrl == null) throw new Exception("Formato de vídeo não suportado.");
            mediaUrl = resolve(src, bestUrl);
            height = bestH;
        }
        if (master.contains("#EXT-X-MEDIA:TYPE=AUDIO")) {
            // áudio separado não é suportado nesta versão
            throw new Exception("Este vídeo tem áudio separado e não pode ser baixado ainda.");
        }

        String media = master.contains("#EXT-X-STREAM-INF") ? new String(fetch(mediaUrl, referer), StandardCharsets.UTF_8) : master;
        if (media.contains("#EXT-X-KEY") && !media.contains("METHOD=NONE")) throw new Exception("Este vídeo usa proteção e não pode ser baixado.");

        String[] lines = media.split("\\r?\\n");
        List<String> segUrls = new ArrayList<>();
        StringBuilder out = new StringBuilder();
        int idx = 0;
        for (String ln : lines) {
            String t = ln.trim();
            if (t.isEmpty()) continue;
            if (t.startsWith("#EXT-X-MAP")) {
                int a = t.indexOf("URI=\"");
                if (a >= 0) {
                    int b = t.indexOf('"', a + 5);
                    String uri = t.substring(a + 5, b);
                    segUrls.add(resolve(mediaUrl, uri));
                    out.append(t, 0, a + 5).append("seg_").append(idx++).append("?k={K}").append(t.substring(b)).append('\n');
                    continue;
                }
            }
            if (t.startsWith("#")) {
                out.append(t).append('\n');
                continue;
            }
            segUrls.add(resolve(mediaUrl, t));
            out.append("seg_").append(idx++).append("?k={K}\n");
        }
        if (segUrls.isEmpty()) throw new Exception("Não encontrei o vídeo para baixar.");

        File dir = OfflineCore.dir(this, id);
        int total = segUrls.size();
        OfflineCore.patch(this, id, "height", height);
        OfflineCore.patch(this, id, "segments", total);

        long bytes = 0;
        String label = m.optString("title", "vídeo");
        for (int i = 0; i < total; i++) {
            if (OfflineCore.readMeta(this, id) == null) throw new Cancelled();
            File f = new File(dir, "seg_" + i);
            if (f.exists()) {
                bytes += Math.max(0, f.length() - 16);
            } else {
                Exception last = null;
                boolean ok = false;
                for (int attempt = 0; attempt < 4 && !ok; attempt++) {
                    try {
                        HttpURLConnection c = open(segUrls.get(i), referer);
                        try (InputStream in = c.getInputStream()) {
                            bytes += OfflineCore.encryptTo(this, in, f);
                        }
                        ok = true;
                    } catch (Exception e) {
                        last = e;
                        if (OfflineCore.readMeta(this, id) == null) throw new Cancelled();
                        Thread.sleep(2000L * (attempt + 1));
                    }
                }
                if (!ok) throw new Exception("A conexão caiu. Toque em tentar de novo.", last);
            }
            int pct = (int) (((i + 1) * 99L) / total);
            OfflineCore.patch(this, id, "pct", pct);
            OfflineCore.patch(this, id, "bytes", bytes);
            update(label, pct);
        }
        File pl = new File(dir, "index.m3u8");
        try (java.io.FileOutputStream o = new java.io.FileOutputStream(pl)) {
            o.write(out.toString().getBytes(StandardCharsets.UTF_8));
        }
    }
}
