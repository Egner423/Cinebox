package br.com.cinebox.app;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.SecureRandom;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Downloads offline: tudo fica na pasta PRIVADA do app (filesDir/offline), fora da galeria e de outros apps.
 * Cada pedaço do vídeo é cifrado (AES-256-CTR); a chave fica protegida pelo Android Keystore.
 */
final class OfflineCore {
    private static final String ALIAS = "cinebox_offline_master";
    private static SecretKey cachedKey;

    private OfflineCore() {}

    static File root(Context c) {
        File f = new File(c.getFilesDir(), "offline");
        if (!f.exists()) f.mkdirs();
        return f;
    }

    static File dir(Context c, String id) {
        return new File(root(c), id.replaceAll("[^a-zA-Z0-9_-]", ""));
    }

    static synchronized SecretKey fileKey(Context c) throws Exception {
        if (cachedKey != null) return cachedKey;
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (!ks.containsAlias(ALIAS)) {
            KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            kg.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build());
            kg.generateKey();
        }
        SecretKey master = (SecretKey) ks.getKey(ALIAS, null);
        File f = new File(root(c), ".k");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        byte[] raw;
        if (f.exists()) {
            byte[] all = readAll(f);
            byte[] iv = new byte[12];
            System.arraycopy(all, 0, iv, 0, 12);
            cipher.init(Cipher.DECRYPT_MODE, master, new GCMParameterSpec(128, iv));
            raw = cipher.doFinal(all, 12, all.length - 12);
        } else {
            raw = new byte[32];
            new SecureRandom().nextBytes(raw);
            cipher.init(Cipher.ENCRYPT_MODE, master);
            byte[] iv = cipher.getIV();
            byte[] ct = cipher.doFinal(raw);
            try (FileOutputStream o = new FileOutputStream(f)) {
                o.write(iv);
                o.write(ct);
            }
        }
        cachedKey = new SecretKeySpec(raw, "AES");
        return cachedKey;
    }

    static byte[] readAll(File f) throws IOException {
        try (FileInputStream in = new FileInputStream(f)) {
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int r;
            while ((r = in.read(buf)) > 0) b.write(buf, 0, r);
            return b.toByteArray();
        }
    }

    /** Copia "in" para o arquivo, cifrando. Devolve os bytes (sem cifra) gravados. */
    static long encryptTo(Context c, InputStream in, File out) throws Exception {
        byte[] iv = new byte[16];
        new SecureRandom().nextBytes(iv);
        Cipher cipher = Cipher.getInstance("AES/CTR/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, fileKey(c), new IvParameterSpec(iv));
        File tmp = new File(out.getPath() + ".part");
        long n = 0;
        try (OutputStream o = new FileOutputStream(tmp)) {
            o.write(iv);
            byte[] buf = new byte[32768];
            int r;
            while ((r = in.read(buf)) > 0) {
                byte[] enc = cipher.update(buf, 0, r);
                if (enc != null) o.write(enc);
                n += r;
            }
            byte[] fin = cipher.doFinal();
            if (fin != null && fin.length > 0) o.write(fin);
        }
        if (out.exists()) out.delete();
        if (!tmp.renameTo(out)) throw new IOException("Não foi possível salvar o arquivo.");
        return n;
    }

    /** Abre um arquivo cifrado e devolve um fluxo já decifrado. */
    static InputStream decryptFrom(Context c, File f) throws Exception {
        FileInputStream in = new FileInputStream(f);
        byte[] iv = new byte[16];
        int got = 0;
        while (got < 16) {
            int r = in.read(iv, got, 16 - got);
            if (r < 0) {
                in.close();
                throw new IOException("Arquivo inválido.");
            }
            got += r;
        }
        Cipher cipher = Cipher.getInstance("AES/CTR/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, fileKey(c), new IvParameterSpec(iv));
        return new javax.crypto.CipherInputStream(in, cipher);
    }

    // ---- metadados ----

    static JSONObject readMeta(Context c, String id) {
        try {
            File f = new File(dir(c, id), "meta.json");
            if (!f.exists()) return null;
            return new JSONObject(new String(readAll(f), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return null;
        }
    }

    static synchronized void writeMeta(Context c, String id, JSONObject m) {
        try {
            File d = dir(c, id);
            d.mkdirs();
            File tmp = new File(d, "meta.json.tmp");
            try (FileOutputStream o = new FileOutputStream(tmp)) {
                o.write(m.toString().getBytes(StandardCharsets.UTF_8));
            }
            File f = new File(d, "meta.json");
            if (f.exists()) f.delete();
            tmp.renameTo(f);
        } catch (Exception ignored) {
        }
    }

    static synchronized void patch(Context c, String id, String key, Object val) {
        JSONObject m = readMeta(c, id);
        if (m == null) return;
        try {
            m.put(key, val);
        } catch (Exception ignored) {
        }
        writeMeta(c, id, m);
    }

    static boolean expired(JSONObject m) {
        long exp = m.optLong("expiresAt", 0);
        return exp > 0 && System.currentTimeMillis() > exp;
    }

    static void deleteRec(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteRec(k);
        f.delete();
    }

    static void remove(Context c, String id) {
        deleteRec(dir(c, id));
    }

    static void clearAll(Context c) {
        File[] kids = root(c).listFiles();
        if (kids == null) return;
        for (File k : kids) if (k.isDirectory()) deleteRec(k);
    }

    /** Lista os downloads; apaga os vencidos. */
    static JSONArray list(Context c) {
        JSONArray out = new JSONArray();
        File[] kids = root(c).listFiles();
        if (kids == null) return out;
        for (File k : kids) {
            if (!k.isDirectory()) continue;
            JSONObject m = readMeta(c, k.getName());
            if (m == null) {
                deleteRec(k);
                continue;
            }
            if (expired(m)) {
                deleteRec(k);
                continue;
            }
            out.put(m);
        }
        return out;
    }
}
