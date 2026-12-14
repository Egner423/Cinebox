package br.com.cinebox.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.TimeUnit;

/** Liga/desliga o aviso de filmes e séries novos (sem serviços externos, sem dados pessoais). */
@CapacitorPlugin(name = "NewTitles")
public class NewTitlesPlugin extends Plugin {
    private static final String WORK = "novos-titulos";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(NewTitlesWorker.PREFS, Context.MODE_PRIVATE);
    }

    private JSObject state() {
        JSObject o = new JSObject();
        o.put("enabled", prefs().getBoolean("enabled", false));
        o.put("allowed", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(state());
    }

    @PluginMethod
    public void enable(PluginCall call) {
        String url = call.getString("url", "");
        String key = call.getString("key", "");
        if (url == null || key == null || !url.startsWith("https://") || key.isEmpty()) {
            call.reject("Configuração inválida.");
            return;
        }
        prefs().edit().putBoolean("enabled", true).putString("url", url).putString("key", key).remove("last").apply();

        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED
                && getActivity() != null) {
            ActivityCompat.requestPermissions(getActivity(), new String[] {Manifest.permission.POST_NOTIFICATIONS}, 9001);
        }

        Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        WorkManager wm = WorkManager.getInstance(getContext());
        wm.enqueueUniquePeriodicWork(
                WORK,
                ExistingPeriodicWorkPolicy.UPDATE,
                new PeriodicWorkRequest.Builder(NewTitlesWorker.class, 15, TimeUnit.MINUTES).setConstraints(net).build());
        wm.enqueue(new OneTimeWorkRequest.Builder(NewTitlesWorker.class).setConstraints(net).build()); // marca o ponto de partida
        call.resolve(state());
    }

    @PluginMethod
    public void disable(PluginCall call) {
        prefs().edit().putBoolean("enabled", false).remove("last").apply();
        WorkManager.getInstance(getContext()).cancelUniqueWork(WORK);
        call.resolve(state());
    }
}
