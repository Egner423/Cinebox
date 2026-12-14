package br.com.cinebox.app;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Modo cinema do player: gira para horizontal e esconde barra de status e de navegação.
 * O usuário ainda pode puxar as barras deslizando a partir da borda (o Android as esconde de novo).
 * Ao sair, volta para a orientação que estava antes.
 */
@CapacitorPlugin(name = "Immersive")
public class ImmersivePlugin extends Plugin {
    private int previousOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
    private boolean active = false;
    private Drawable previousBackground = null;

    @PluginMethod
    public void enter(final PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null) {
            call.reject("Sem atividade");
            return;
        }
        activity.runOnUiThread(() -> {
            if (!active) {
                previousOrientation = activity.getRequestedOrientation();
                previousBackground = activity.getWindow().getDecorView().getBackground();
                active = true;
            }
            activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            Window window = activity.getWindow();
            WindowCompat.setDecorFitsSystemWindows(window, false);
            // Fundo preto: a faixa do "notch"/borda não pode ficar cinza.
            window.getDecorView().setBackgroundColor(Color.BLACK);
            window.setStatusBarColor(Color.BLACK);
            window.setNavigationBarColor(Color.BLACK);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                        ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                        : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                window.setAttributes(lp);
            }
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsetsCompat.Type.systemBars());
            call.resolve();
        });
    }

    @PluginMethod
    public void exit(final PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            if (active) {
                activity.setRequestedOrientation(previousOrientation);
                active = false;
            }
            Window window = activity.getWindow();
            WindowCompat.setDecorFitsSystemWindows(window, true);
            if (previousBackground != null) window.getDecorView().setBackground(previousBackground);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;
                window.setAttributes(lp);
            }
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
            controller.show(WindowInsetsCompat.Type.systemBars());
            call.resolve();
        });
    }
}
