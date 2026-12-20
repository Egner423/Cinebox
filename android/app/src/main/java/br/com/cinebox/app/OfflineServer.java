package br.com.cinebox.app;

import android.content.Context;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import org.json.JSONObject;

/**
 * Servidor local (só 127.0.0.1) que entrega o vídeo baixado ao player, decifrando na hora.
 * Exige um código aleatório gerado a cada abertura do app; fora do app o arquivo não toca.
 */
final class OfflineServer {
    private static OfflineServer instance;
    private final Context ctx;
    private ServerSocket server;
    private final String token;

    private OfflineServer(Context c) {
        ctx = c.getApplicationContext();
        byte[] b = new byte[18];
        new SecureRandom().nextBytes(b);
        token = android.util.Base64.encodeToString(b, android.util.Base64.URL_SAFE | android.util.Base64.NO_WRAP | android.util.Base64.NO_PADDING);
    }

    static synchronized OfflineServer get(Context c) throws Exception {
        if (instance == null) {
            OfflineServer s = new OfflineServer(c);
            s.start();
            instance = s;
        }
        return instance;
    }

    private void start() throws Exception {
        server = new ServerSocket(0, 16, InetAddress.getByName("127.0.0.1"));
        Thread t = new Thread(() -> {
            while (!server.isClosed()) {
                try {
                    final Socket s = server.accept();
                    new Thread(() -> handle(s), "cinebox-offline-conn").start();
                } catch (Exception e) {
                    break;
                }
            }
        }, "cinebox-offline-server");
        t.setDaemon(true);
        t.start();
    }

    /** Endereço da lista de reprodução de um download (ou null se vencido/inexistente). */
    String playUrl(String id) {
        JSONObject m = OfflineCore.readMeta(ctx, id);
        if (m == null || OfflineCore.expired(m) || !"done".equals(m.optString("state"))) return null;
        String safe = OfflineCore.dir(ctx, id).getName();
        return "http://127.0.0.1:" + server.getLocalPort() + "/" + safe + "/index.m3u8?k=" + token;
    }

    private static void head(OutputStream o, int code, String type, long len) throws Exception {
        String h = "HTTP/1.1 " + code + (code == 200 ? " OK" : " Error") + "\r\n"
                + "Content-Type: " + type + "\r\n"
                + (len >= 0 ? "Content-Length: " + len + "\r\n" : "")
                + "Access-Control-Allow-Origin: *\r\n"
                + "Cache-Control: no-store\r\n"
                + "Connection: close\r\n\r\n";
        o.write(h.getBytes(StandardCharsets.UTF_8));
    }

    private void handle(Socket s) {
        try {
            s.setSoTimeout(15000);
            BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8));
            String line = r.readLine();
            String l;
            while ((l = r.readLine()) != null && !l.isEmpty()) {
                /* ignora cabeçalhos */
            }
            OutputStream o = s.getOutputStream();
            if (line == null || !line.startsWith("GET ")) {
                head(o, 405, "text/plain", 0);
                return;
            }
            String path = line.split(" ")[1];
            String query = "";
            int q = path.indexOf('?');
            if (q >= 0) {
                query = path.substring(q + 1);
                path = path.substring(0, q);
            }
            if (!query.contains("k=" + token)) {
                head(o, 403, "text/plain", 0);
                return;
            }
            String[] parts = path.split("/");
            if (parts.length != 3 || parts[2].contains("..")) {
                head(o, 404, "text/plain", 0);
                return;
            }
            JSONObject m = OfflineCore.readMeta(ctx, parts[1]);
            if (m == null || OfflineCore.expired(m)) {
                head(o, 410, "text/plain", 0);
                return;
            }
            File f = new File(OfflineCore.dir(ctx, parts[1]), parts[2]);
            if (!f.exists()) {
                head(o, 404, "text/plain", 0);
                return;
            }
            if (parts[2].equals("index.m3u8")) {
                byte[] body = OfflineCore.readAll(f);
                String txt = new String(body, StandardCharsets.UTF_8).replace("{K}", token);
                byte[] out = txt.getBytes(StandardCharsets.UTF_8);
                head(o, 200, "application/vnd.apple.mpegurl", out.length);
                o.write(out);
            } else {
                head(o, 200, "application/octet-stream", Math.max(0, f.length() - 16));
                try (InputStream in = OfflineCore.decryptFrom(ctx, f)) {
                    byte[] buf = new byte[32768];
                    int n;
                    while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                }
            }
            o.flush();
        } catch (Exception ignored) {
        } finally {
            try {
                s.close();
            } catch (Exception ignored) {
            }
        }
    }
}
