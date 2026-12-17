package br.com.cinebox.app;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Lista de envios guardada no aparelho (sobrevive ao app fechado). Acesso sincronizado. */
final class BgUploadStore {
    private static final String PREFS = "cinebox_bgupload";
    private static final String KEY = "jobs";

    private BgUploadStore() {}

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized JSONArray all(Context c) {
        try {
            return new JSONArray(prefs(c).getString(KEY, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static void save(Context c, JSONArray a) {
        prefs(c).edit().putString(KEY, a.toString()).apply();
    }

    static synchronized void add(Context c, JSONObject job) {
        JSONArray a = all(c);
        a.put(job);
        save(c, a);
    }

    static synchronized JSONObject get(Context c, String id) {
        JSONArray a = all(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) return o;
        }
        return null;
    }

    /** Atualiza campos de um envio. Retorna false se ele não existe mais (ex.: cancelado). */
    static synchronized boolean update(Context c, String id, JSONObject fields) {
        JSONArray a = all(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) {
                try {
                    java.util.Iterator<String> it = fields.keys();
                    while (it.hasNext()) {
                        String k = it.next();
                        o.put(k, fields.get(k));
                    }
                } catch (JSONException ignored) {
                }
                save(c, a);
                return true;
            }
        }
        return false;
    }

    static synchronized void remove(Context c, String id) {
        JSONArray a = all(c);
        JSONArray out = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && !id.equals(o.optString("id"))) out.put(o);
        }
        save(c, out);
    }

    /** Próximo envio que ainda precisa rodar (na fila ou interrompido), na ordem de entrada. */
    static synchronized JSONObject nextPending(Context c) {
        JSONArray a = all(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            String s = o.optString("state");
            if ("queued".equals(s) || "uploading".equals(s)) return o;
        }
        return null;
    }

    static synchronized int pendingCount(Context c) {
        JSONArray a = all(c);
        int n = 0;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            String s = o.optString("state");
            if ("queued".equals(s) || "uploading".equals(s)) n++;
        }
        return n;
    }
}
