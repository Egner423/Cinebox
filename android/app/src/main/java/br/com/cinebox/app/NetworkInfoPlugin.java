package br.com.cinebox.app;

import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Informa se o Android está usando DNS privado com um servidor escolhido pelo usuário
 * (Configurações > Rede > DNS privado > "Nome do host do provedor"). Não lê dados pessoais
 * nem monitora outros apps: só o estado da conexão atual.
 * O modo "Automático" NÃO conta (é o padrão do Android).
 */
@CapacitorPlugin(name = "NetworkInfo")
public class NetworkInfoPlugin extends Plugin {

    @PluginMethod
    public void privateDns(PluginCall call) {
        JSObject res = new JSObject();
        boolean strict = false;
        boolean known = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                ConnectivityManager cm =
                        (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
                Network network = cm == null ? null : cm.getActiveNetwork();
                LinkProperties lp = network == null ? null : cm.getLinkProperties(network);
                if (lp != null) {
                    known = true;
                    String host = lp.getPrivateDnsServerName();
                    strict = lp.isPrivateDnsActive() && host != null && !host.isEmpty();
                }
            } catch (Exception ignored) {
                known = false;
            }
        }
        res.put("known", known);
        res.put("strict", strict);
        call.resolve(res);
    }

    @PluginMethod
    public void openNetworkSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_WIRELESS_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Não foi possível abrir as configurações.");
        }
    }
}
