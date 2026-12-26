package app.eatwell.recipes;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.List;

/** Sends a cooking video to Google's Gemini API and returns its answer. Plain Java, so it can be tested off the phone. */
final class Gemini {
    static String base = "https://generativelanguage.googleapis.com/";
    static long inlineMax = 6L * 1024 * 1024;
    static int pollMs = 1500;
    private static final Charset UTF8 = Charset.forName("UTF-8");
    private static final char[] B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".toCharArray();

    private Gemini() { }

    static final class Reply {
        final int status;
        final String body;
        Reply(int s, String b) { status = s; body = b; }
    }

    static String mime(String name) {
        return name.endsWith(".jpg") ? "image/jpeg" : name.endsWith(".webp") ? "image/webp" : name.endsWith(".png") ? "image/png" : name.endsWith(".webm") ? "video/webm" : name.endsWith(".m4a") ? "audio/mp4" : "video/mp4";
    }

    static Reply models(String key) throws IOException { return call("GET", base + "v1beta/models?pageSize=200", key, null, 20000); }

    /** Puts the media in front of the question, asks, and always removes uploaded copies afterwards. */
    static Reply ask(String key, String model, String body, List<File> files) throws Exception {
        List<String> uploaded = new ArrayList<String>();
        try {
            JSONObject b = new JSONObject(body);
            JSONObject first = b.getJSONArray("contents").getJSONObject(0);
            JSONArray old = first.getJSONArray("parts"), parts = new JSONArray();
            long total = 0;
            for (File f : files) total += f.length();
            for (File f : files) {
                JSONObject p = new JSONObject();
                String type = mime(f.getName());
                if (total <= inlineMax) {
                    p.put("inline_data", new JSONObject().put("mime_type", type).put("data", base64(f)));
                } else {
                    JSONObject up = upload(key, f, type);
                    uploaded.add(up.getString("name"));
                    p.put("file_data", new JSONObject().put("mime_type", type).put("file_uri", ready(key, up)));
                }
                parts.put(p);
            }
            for (int i = 0; i < old.length(); i++) parts.put(old.get(i));
            first.put("parts", parts);
            return call("POST", base + "v1beta/models/" + model + ":generateContent", key, b.toString().getBytes(UTF8), 240000);
        } finally {
            for (String n : uploaded) {
                try { call("DELETE", base + "v1beta/" + n, key, null, 10000); } catch (IOException e) { /* Google deletes it after 48 hours anyway */ }
            }
        }
    }

    /** Videos are only ever sent to Google, whatever address an answer names. */
    static boolean google(String address) throws IOException {
        URL u = new URL(address), b = new URL(base);
        return u.getProtocol().equals(b.getProtocol()) && (u.getHost().equals(b.getHost()) || u.getHost().endsWith(".googleapis.com"));
    }

    private static JSONObject upload(String key, File f, String type) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(base + "upload/v1beta/files").openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(false); // the key must never travel to another address
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("x-goog-api-key", key);
        c.setRequestProperty("X-Goog-Upload-Protocol", "resumable");
        c.setRequestProperty("X-Goog-Upload-Command", "start");
        c.setRequestProperty("X-Goog-Upload-Header-Content-Length", String.valueOf(f.length()));
        c.setRequestProperty("X-Goog-Upload-Header-Content-Type", type);
        c.setRequestProperty("Content-Type", "application/json");
        send(c, "{\"file\":{\"display_name\":\"recipe\"}}".getBytes(UTF8));
        int s = c.getResponseCode();
        String to = c.getHeaderField("x-goog-upload-url");
        String err = s >= 300 || to == null ? text(c) : "";
        c.disconnect();
        if (s >= 300 || to == null) throw new Refused(new Reply(s, err));
        if (!google(to)) throw new IOException("Unexpected upload address");

        c = (HttpURLConnection) new URL(to).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(180000);
        c.setInstanceFollowRedirects(false);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setFixedLengthStreamingMode(f.length());
        c.setRequestProperty("X-Goog-Upload-Offset", "0");
        c.setRequestProperty("X-Goog-Upload-Command", "upload, finalize");
        OutputStream o = c.getOutputStream();
        InputStream in = new FileInputStream(f);
        try {
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
        } finally { in.close(); o.close(); }
        s = c.getResponseCode();
        String t = text(c);
        c.disconnect();
        if (s >= 300) throw new Refused(new Reply(s, t));
        return new JSONObject(t).getJSONObject("file");
    }

    private static String ready(String key, JSONObject file) throws Exception {
        long end = System.currentTimeMillis() + 120000;
        while ("PROCESSING".equals(file.optString("state")) && System.currentTimeMillis() < end) {
            Thread.sleep(pollMs);
            Reply r = call("GET", base + "v1beta/" + file.getString("name"), key, null, 15000);
            if (r.status == 200) file = new JSONObject(r.body);
        }
        if ("FAILED".equals(file.optString("state"))) throw new Refused(new Reply(422, "{}"));
        return file.getString("uri");
    }

    /** Carries an error answer from the upload steps back to the screens. */
    static final class Refused extends Exception {
        final Reply reply;
        Refused(Reply r) { super("refused"); reply = r; }
    }

    private static Reply call(String method, String url, String key, byte[] body, int timeout) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(timeout);
        c.setInstanceFollowRedirects(false); // the key must never travel to another address
        c.setRequestMethod(method);
        c.setRequestProperty("x-goog-api-key", key);
        if (body != null) {
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setFixedLengthStreamingMode(body.length);
            send(c, body);
        }
        try { return new Reply(c.getResponseCode(), text(c)); } finally { c.disconnect(); }
    }

    private static void send(HttpURLConnection c, byte[] b) throws IOException {
        OutputStream o = c.getOutputStream();
        try { o.write(b); } finally { o.close(); }
    }

    private static String text(HttpURLConnection c) throws IOException {
        InputStream in = c.getResponseCode() >= 400 ? c.getErrorStream() : c.getInputStream();
        if (in == null) return "";
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        try {
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0 && o.size() < 8 * 1024 * 1024) o.write(b, 0, n);
        } finally { in.close(); }
        return new String(o.toByteArray(), UTF8);
    }

    static String base64(File f) throws IOException {
        byte[] d = new byte[(int) f.length()];
        InputStream in = new FileInputStream(f);
        try {
            int at = 0, n;
            while (at < d.length && (n = in.read(d, at, d.length - at)) > 0) at += n;
        } finally { in.close(); }
        StringBuilder s = new StringBuilder((d.length + 2) / 3 * 4);
        for (int i = 0; i < d.length; i += 3) {
            int v = (d[i] & 255) << 16 | (i + 1 < d.length ? (d[i + 1] & 255) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 255 : 0);
            s.append(B64[v >> 18]).append(B64[v >> 12 & 63]).append(i + 1 < d.length ? B64[v >> 6 & 63] : '=').append(i + 2 < d.length ? B64[v & 63] : '=');
        }
        return s.toString();
    }
}
