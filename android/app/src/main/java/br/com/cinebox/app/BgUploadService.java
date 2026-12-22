package br.com.cinebox.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.ParcelFileDescriptor;
import android.util.Base64;
import android.webkit.CookieManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.channels.FileChannel;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Serviço em primeiro plano que envia os vídeos para a Bunny (protocolo TUS) mesmo com o app fechado,
 * mostrando uma notificação com o andamento. Um vídeo por vez, na ordem da fila.
 */
public class BgUploadService extends Service {
    static final String CHANNEL = "envios";
    private static final int NOTIF_RUN = 7101;
    private static final int NOTIF_DONE = 7102;
    private static final String TUS = "https://video.bunnycdn.com/tusupload";
    private static final int CHUNK = 4 * 1024 * 1024;

    private static volatile boolean running = false;
    private volatile boolean worker = false;

    static void start(Context c) {
        Intent i = new Intent(c, BgUploadService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) c.startForegroundService(i);
        else c.startService(i);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        ensureChannel(this);
        Notification n = notification("Preparando envio…", 0, true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_RUN, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(NOTIF_RUN, n);
        }
        synchronized (BgUploadService.class) {
            if (!running) {
                running = true;
                worker = true;
                new Thread(this::loop, "cinebox-upload").start();
            }
        }
        return START_STICKY;
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Envio de vídeos", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Andamento do envio de vídeos");
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    private Notification notification(String text, int pct, boolean indeterminate) {
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_sys_upload)
                .setContentTitle("CINEBOX · enviando vídeo")
                .setContentText(text)
                .setProgress(100, pct, indeterminate)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(pi)
                .build();
    }

    private void updateNotification(String text, int pct) {
        try {
            NotificationManagerCompat.from(this).notify(NOTIF_RUN, notification(text, pct, false));
        } catch (SecurityException ignored) {
        }
    }

    private void finalNote(String text) {
        try {
            Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification n = new NotificationCompat.Builder(this, CHANNEL)
                    .setSmallIcon(android.R.drawable.stat_sys_upload_done)
                    .setContentTitle("CINEBOX")
                    .setContentText(text)
                    .setAutoCancel(true)
                    .setContentIntent(pi)
                    .build();
            NotificationManagerCompat.from(this).notify(NOTIF_DONE, n);
        } catch (SecurityException ignored) {
        }
    }

    private void loop() {
        int ok = 0;
        int failed = 0;
        try {
            while (true) {
                JSONObject job = BgUploadStore.nextPending(this);
                if (job == null) break;
                String id = job.optString("id");
                int total = ok + failed + BgUploadStore.pendingCount(this);
                String label = job.optString("title", "vídeo");
                try {
                    set(id, "state", "uploading");
                    upload(job, ok + failed + 1, total, label);
                    if (BgUploadStore.get(this, id) == null) continue; // cancelado
                    boolean attached = attach(job);
                    set(id, "state", attached ? "attached" : "uploaded");
                    ok++;
                } catch (CancelledException e) {
                    // removido pelo usuário: segue para o próximo
                } catch (Exception e) {
                    String msg = e.getMessage() == null ? "Falha no envio." : e.getMessage();
                    setError(id, msg);
                    failed++;
                }
            }
        } finally {
            synchronized (BgUploadService.class) {
                running = false;
            }
            stopForeground(true);
            if (ok + failed > 0) {
                finalNote(failed == 0
                        ? (ok == 1 ? "Vídeo enviado! Abra o app para publicar." : ok + " vídeos enviados! Abra o app para publicar.")
                        : ok + " enviado(s), " + failed + " com erro. Abra o app para tentar de novo.");
            }
            stopSelf();
        }
    }

    private static class CancelledException extends Exception {}

    private void set(String id, String key, Object value) {
        try {
            BgUploadStore.update(this, id, new JSONObject().put(key, value));
        } catch (JSONException ignored) {
        }
    }

    private void setError(String id, String msg) {
        try {
            BgUploadStore.update(this, id, new JSONObject().put("state", "error").put("error", msg));
        } catch (JSONException ignored) {
        }
    }

    private HttpURLConnection open(String url, String method, JSONObject job) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setRequestMethod(method);
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setRequestProperty("Tus-Resumable", "1.0.0");
        c.setRequestProperty("AuthorizationSignature", job.optString("signature"));
        c.setRequestProperty("AuthorizationExpire", String.valueOf(job.optLong("expire")));
        c.setRequestProperty("VideoId", job.optString("videoId"));
        c.setRequestProperty("LibraryId", job.optString("libraryId"));
        return c;
    }

    private static String b64(String s) {
        return Base64.encodeToString(s.getBytes(java.nio.charset.StandardCharsets.UTF_8), Base64.NO_WRAP);
    }

    /** Envia o arquivo inteiro; retoma do ponto em que parou e tenta de novo se a internet cair. */
    private void upload(JSONObject job, int index, int total, String label) throws Exception {
        String id = job.optString("id");
        long size = job.optLong("size");
        Uri uri = Uri.parse(job.optString("uri"));
        if (job.optLong("expire") * 1000 < System.currentTimeMillis() + 60_000) {
            throw new IOException("A autorização de envio expirou. Abra o app e tente de novo.");
        }

        String location = job.optString("location", "");
        int failures = 0;
        long[] delays = {2000, 5000, 10000, 20000, 30000, 60000};
        while (true) {
            if (BgUploadStore.get(this, id) == null) throw new CancelledException();
            try {
                if (location.isEmpty()) {
                    HttpURLConnection c = open(TUS, "POST", job);
                    c.setRequestProperty("Upload-Length", String.valueOf(size));
                    String meta = "filetype " + b64(job.optString("mime", "video/mp4")) + ",title " + b64(label);
                    c.setRequestProperty("Upload-Metadata", meta);
                    c.setFixedLengthStreamingMode(0);
                    c.setDoOutput(true);
                    c.getOutputStream().close();
                    int code = c.getResponseCode();
                    String loc = c.getHeaderField("Location");
                    c.disconnect();
                    if (code != 201 || loc == null) throw new IOException("A Bunny recusou o envio (código " + code + ").");
                    location = new URL(new URL(TUS), loc).toString();
                    set(id, "location", location);
                }

                long offset;
                HttpURLConnection h = open(location, "HEAD", job);
                int hc = h.getResponseCode();
                String off = h.getHeaderField("Upload-Offset");
                h.disconnect();
                if (hc == 404 || hc == 410 || hc == 403) {
                    location = "";
                    set(id, "location", "");
                    throw new IOException("Reiniciando o envio…");
                }
                if (hc >= 400 || off == null) throw new IOException("Não foi possível retomar (código " + hc + ").");
                offset = Long.parseLong(off.trim());

                ParcelFileDescriptor pfd = getContentResolver().openFileDescriptor(uri, "r");
                if (pfd == null) throw new IOException("Não foi possível abrir o vídeo no aparelho.");
                try (FileInputStream in = new FileInputStream(pfd.getFileDescriptor())) {
                    FileChannel ch = in.getChannel();
                    byte[] buf = new byte[64 * 1024];
                    while (offset < size) {
                        if (BgUploadStore.get(this, id) == null) throw new CancelledException();
                        int len = (int) Math.min(CHUNK, size - offset);
                        ch.position(offset);
                        HttpURLConnection p = open(location, "PATCH", job);
                        p.setDoOutput(true);
                        p.setRequestProperty("Content-Type", "application/offset+octet-stream");
                        p.setRequestProperty("Upload-Offset", String.valueOf(offset));
                        p.setFixedLengthStreamingMode(len);
                        long sentInChunk = 0;
                        long lastTick = 0;
                        try (OutputStream out = p.getOutputStream()) {
                            while (sentInChunk < len) {
                                int r = in.read(buf, 0, (int) Math.min(buf.length, len - sentInChunk));
                                if (r < 0) throw new IOException("O arquivo terminou antes do esperado.");
                                out.write(buf, 0, r);
                                sentInChunk += r;
                                long now = System.currentTimeMillis();
                                if (now - lastTick > 1000) {
                                    lastTick = now;
                                    int live = (int) ((offset + sentInChunk) * 100 / Math.max(1, size));
                                    try {
                                        BgUploadStore.update(this, id, new JSONObject().put("pct", live).put("note", ""));
                                    } catch (JSONException ignored) {
                                    }
                                }
                            }
                        }
                        int pc = p.getResponseCode();
                        String newOff = p.getHeaderField("Upload-Offset");
                        p.disconnect();
                        if (pc != 204 || newOff == null) throw new IOException("Falha ao enviar parte do vídeo (código " + pc + ").");
                        offset = Long.parseLong(newOff.trim());
                        failures = 0;
                        int pct = (int) (offset * 100 / Math.max(1, size));
                        try {
                            BgUploadStore.update(this, id, new JSONObject().put("sent", offset).put("pct", pct));
                        } catch (JSONException ignored) {
                        }
                        updateNotification((total > 1 ? "Vídeo " + index + " de " + total + " · " : "") + label + " · " + pct + "%", pct);
                    }
                } finally {
                    pfd.close();
                }
                return;
            } catch (CancelledException e) {
                throw e;
            } catch (IOException e) {
                String why = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                if (failures >= delays.length) throw new IOException("O envio falhou (" + why + "). Verifique a internet e tente de novo.");
                set(id, "note", "Tentativa " + (failures + 1) + " de " + delays.length + " falhou: " + why);
                updateNotification("Sem conexão… tentando de novo", 0);
                try {
                    Thread.sleep(delays[failures]);
                } catch (InterruptedException ie) {
                    throw e;
                }
                failures++;
            }
        }
    }

    /**
     * Liga o vídeo enviado ao filme/episódio chamando o servidor com a sessão do app (mesmos cookies do WebView).
     * Se não der (sessão expirada etc.), o app termina isso sozinho quando for aberto.
     */
    private boolean attach(JSONObject job) {
        String base = job.optString("siteUrl");
        if (base.isEmpty()) return false;
        try {
            String url = base + "/api/admin/anexar-video";
            CookieManager cm = CookieManager.getInstance();
            String cookie = cm.getCookie(base);
            if (cookie == null || cookie.isEmpty()) return false;
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestMethod("POST");
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("X-Cinebox-App", "1");
            c.setRequestProperty("Cookie", cookie);
            JSONObject body = new JSONObject()
                    .put("kind", job.optString("kind"))
                    .put("id", job.optString("targetId"))
                    .put("playbackUrl", job.optString("playbackUrl"));
            byte[] data = body.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
            c.setFixedLengthStreamingMode(data.length);
            c.setDoOutput(true);
            try (OutputStream out = c.getOutputStream()) {
                out.write(data);
            }
            int code = c.getResponseCode();
            // A sessão pode ter sido renovada: guarda os novos cookies para o app continuar logado.
            List<String> set = c.getHeaderFields().get("Set-Cookie");
            if (set != null) {
                for (String s : set) cm.setCookie(base, s);
                cm.flush();
            }
            try (InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream()) {
                if (in != null) while (in.read() >= 0) { /* descarta */ }
            } catch (IOException ignored) {
            }
            c.disconnect();
            return code == 200;
        } catch (Exception e) {
            return false;
        }
    }
}
