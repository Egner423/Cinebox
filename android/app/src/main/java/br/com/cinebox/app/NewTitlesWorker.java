package br.com.cinebox.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * A cada ~15 min (quando há internet) pergunta ao catálogo público se foi publicado algum título novo
 * e avisa com uma notificação. Só lê títulos publicados (leitura pública); não envia dado nenhum.
 */
public class NewTitlesWorker extends Worker {
    static final String PREFS = "cinebox_notificacoes";
    static final String CHANNEL = "novos_titulos";

    public NewTitlesWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!prefs.getBoolean("enabled", false)) return Result.success();
        String base = prefs.getString("url", "");
        String key = prefs.getString("key", "");
        if (base.isEmpty() || key.isEmpty()) return Result.success();
        String last = prefs.getString("last", "");

        try {
            String q = "/rest/v1/titles?select=title,published_at&is_published=eq.true&published_at=not.is.null"
                    + "&order=published_at.desc&limit=" + (last.isEmpty() ? "1" : "5");
            if (!last.isEmpty()) q += "&published_at=gt." + URLEncoder.encode(last, "UTF-8");
            JSONArray rows = new JSONArray(get(base + q, key));
            if (rows.length() == 0) return Result.success();

            String newest = rows.getJSONObject(0).getString("published_at");
            prefs.edit().putString("last", newest).apply();
            if (last.isEmpty()) return Result.success(); // primeira vez: só marca o ponto de partida

            String text;
            if (rows.length() == 1) {
                text = rows.getJSONObject(0).getString("title");
            } else {
                text = rows.length() + " novos títulos para assistir";
            }
            notifyNew(ctx, rows.length() == 1 ? "Novo no CINEBOX" : "Novidades no CINEBOX", text);
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }

    private static String get(String url, String key) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(15000);
        c.setRequestProperty("apikey", key);
        c.setRequestProperty("Authorization", "Bearer " + key);
        c.setRequestProperty("Accept", "application/json");
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = r.readLine()) != null) sb.append(line);
            return sb.toString();
        } finally {
            c.disconnect();
        }
    }

    private static void notifyNew(Context ctx, String title, String text) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Filmes e séries novos", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Avisa quando um título novo é publicado");
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (open != null) open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = open == null ? null : PendingIntent.getActivity(ctx, 0, open, flags);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_cinebox)
                .setContentTitle(title)
                .setContentText(text)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        if (pi != null) b.setContentIntent(pi);
        try {
            NotificationManagerCompat.from(ctx).notify((int) (System.currentTimeMillis() % Integer.MAX_VALUE), b.build());
        } catch (SecurityException ignored) {
            // sem permissão de notificação
        }
    }
}
