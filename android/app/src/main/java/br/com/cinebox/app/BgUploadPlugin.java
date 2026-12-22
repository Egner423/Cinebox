package br.com.cinebox.app;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Ponte entre o painel de envios (web) e o serviço nativo que envia vídeos com o app fechado. */
@CapacitorPlugin(name = "BgUpload")
public class BgUploadPlugin extends Plugin {

    @PluginMethod
    public void pick(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("video/*");
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, Boolean.TRUE.equals(call.getBoolean("multiple", false)));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSArray items = new JSArray();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Intent d = result.getData();
            if (d.getClipData() != null) {
                ClipData cd = d.getClipData();
                for (int k = 0; k < cd.getItemCount(); k++) add(items, cd.getItemAt(k).getUri());
            } else if (d.getData() != null) {
                add(items, d.getData());
            }
        }
        JSObject res = new JSObject();
        res.put("items", items);
        call.resolve(res);
    }

    private void add(JSArray items, Uri uri) {
        try {
            getContext().getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception ignored) {
        }
        String name = "video";
        long size = 0;
        try (Cursor c = getContext().getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int n = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                int s = c.getColumnIndex(OpenableColumns.SIZE);
                if (n >= 0) name = c.getString(n);
                if (s >= 0) size = c.getLong(s);
            }
        } catch (Exception ignored) {
        }
        String mime = getContext().getContentResolver().getType(uri);
        JSObject o = new JSObject();
        o.put("uri", uri.toString());
        o.put("name", name);
        o.put("size", size);
        o.put("mime", mime == null ? "video/mp4" : mime);
        items.put(o);
    }

    @PluginMethod
    public void start(PluginCall call) {
        String id = call.getString("id", "");
        String uri = call.getString("uri", "");
        String signature = call.getString("signature", "");
        String videoId = call.getString("videoId", "");
        String libraryId = call.getString("libraryId", "");
        // optLong aceita número inteiro, longo ou texto (getLong devolvia 0 para alguns números)
        long expire = call.getData().optLong("expire", 0L);
        long size = call.getData().optLong("size", 0L);
        if (id == null || id.isEmpty() || uri == null || uri.isEmpty() || videoId == null || videoId.isEmpty() || size <= 0) {
            call.reject("Dados do envio inválidos.");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("id", id);
            o.put("uri", uri);
            o.put("size", size);
            o.put("mime", call.getString("mime", "video/mp4"));
            o.put("title", call.getString("title", "vídeo"));
            o.put("signature", signature);
            o.put("expire", expire);
            o.put("videoId", videoId);
            o.put("libraryId", libraryId);
            o.put("kind", call.getString("kind", ""));
            o.put("targetId", call.getString("targetId", ""));
            o.put("playbackUrl", call.getString("playbackUrl", ""));
            o.put("siteUrl", call.getString("siteUrl", ""));
            o.put("state", "queued");
            o.put("pct", 0);
            o.put("sent", 0);
            BgUploadStore.remove(getContext(), id);
            BgUploadStore.add(getContext(), o);
        } catch (JSONException e) {
            call.reject("Dados do envio inválidos.");
            return;
        }

        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED
                && getActivity() != null) {
            ActivityCompat.requestPermissions(getActivity(), new String[] {Manifest.permission.POST_NOTIFICATIONS}, 9002);
        }
        BgUploadService.start(getContext());
        call.resolve();
    }

    /** Situação de todos os envios guardados no aparelho. */
    @PluginMethod
    public void status(PluginCall call) {
        JSArray arr = new JSArray();
        JSONArray all = BgUploadStore.all(getContext());
        for (int i = 0; i < all.length(); i++) {
            JSONObject o = all.optJSONObject(i);
            if (o == null) continue;
            JSObject j = new JSObject();
            j.put("id", o.optString("id"));
            j.put("state", o.optString("state"));
            j.put("pct", o.optInt("pct"));
            j.put("error", o.optString("error", ""));
            j.put("note", o.optString("note", ""));
            arr.put(j);
        }
        JSObject res = new JSObject();
        res.put("jobs", arr);
        call.resolve(res);
    }

    /** Reinicia um envio que deu erro (ou foi interrompido), do ponto em que parou. */
    @PluginMethod
    public void retry(PluginCall call) {
        String id = call.getString("id", "");
        try {
            BgUploadStore.update(getContext(), id, new JSONObject().put("state", "queued").put("error", ""));
        } catch (JSONException ignored) {
        }
        BgUploadService.start(getContext());
        call.resolve();
    }

    /** Remove o envio da lista (cancela se estiver rodando). */
    @PluginMethod
    public void remove(PluginCall call) {
        BgUploadStore.remove(getContext(), call.getString("id", ""));
        call.resolve();
    }
}
