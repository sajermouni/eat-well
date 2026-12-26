package app.eatwell.recipes;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** Eat Well: a private recipe box. The screens live in assets/www; this class gives them storage, page loading and photos. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final Pattern IMG = Pattern.compile("[a-z0-9]{1,40}\\.jpg");
    private static final int REQ_PHOTO = 1, REQ_EXPORT = 2, REQ_IMPORT = 3, REQ_VIDEO = 4;
    private static final long MAX_VIDEO = 400L * 1024 * 1024;
    private static final Pattern CLIP = Pattern.compile("[a-z0-9]{1,40}\\.(mp4|m4a|jpg|webp|png)");
    private static final int MAX_PAGE = 12 * 1024 * 1024, MAX_IMG = 25 * 1024 * 1024, MAX_PIXELS = 16000000;
    private static final long MAX_RESTORE = 600L * 1024 * 1024;
    private static final Charset UTF8 = Charset.forName("UTF-8");

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService pool = Executors.newFixedThreadPool(3);
    private final Map<String, String> results = new ConcurrentHashMap<String, String>();
    private FrameLayout root;
    private WebView web;
    private View browser;
    private WebView browserWeb;
    private String browserId;
    private ValueCallback<Uri[]> photoCb;
    private String fileId, exportJson;
    private volatile String shared = "", sharedVideo = "";
    private String ua;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String def = WebSettings.getDefaultUserAgent(this);
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(def);
        String v = m.find() ? m.group(1) : "140";
        ua = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" + v + ".0.0.0 Mobile Safari/537.36";
        imgDir().mkdirs();
        clearClips();
        takeShare(getIntent());
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        setContentView(root);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setUpMain();
        web.loadUrl(HOME);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void setUpMain() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // needed to read a photo you pick
        s.setTextZoom(Math.min(s.getTextZoom(), 125)); // follows the phone's font size, within what the layout can hold
        s.setSupportZoom(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                return serve(r.getUrl());
            }
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView w, String url) {
                return !HOST.equals(Uri.parse(url).getHost()); // the app's own window never leaves the app
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (photoCb != null) photoCb.onReceiveValue(null);
                photoCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("image/*");
                try {
                    startActivityForResult(i, REQ_PHOTO);
                } catch (ActivityNotFoundException e) {
                    photoCb = null;
                    return false;
                }
                return true;
            }
        });
    }

    /** Serves the app's own files and saved photos. Everything else is refused, so the screens themselves never go online. */
    private WebResourceResponse serve(Uri u) {
        try {
            String path = u.getPath();
            if (HOST.equals(u.getHost()) && path != null && !path.contains("..")) {
                if (path.startsWith("/img/")) {
                    String n = path.substring(5);
                    File f = new File(imgDir(), n);
                    if (IMG.matcher(n).matches() && f.exists()) return new WebResourceResponse("image/jpeg", null, new FileInputStream(f));
                } else {
                    String p = path.equals("/") ? "/index.html" : path;
                    String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css"
                            : p.endsWith(".svg") ? "image/svg+xml" : p.endsWith(".woff2") ? "font/woff2" : p.endsWith(".txt") ? "text/plain" : "application/octet-stream";
                    return new WebResourceResponse(t, "UTF-8", getAssets().open("www" + p));
                }
            }
        } catch (IOException e) { /* falls through to 404 */ }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    private File imgDir() { return new File(getFilesDir(), "img"); }

    // ---------- sharing a link into the app ----------
    private void takeShare(Intent i) {
        if (i != null && Intent.ACTION_SEND.equals(i.getAction())) {
            CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            final Uri clip = i.getType() != null && i.getType().startsWith("video/") ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
            shared = t == null || clip != null ? "" : t.toString();
            if (clip != null) pool.execute(new Runnable() {
                public void run() { sharedVideo = copyClip(clip); if (sharedVideo.length() > 0) js("window.App&&App.shared()"); else js("window.App&&App.toast('That video could not be opened')"); }
            });
            i.setAction(Intent.ACTION_MAIN); // do not read the same link again after a rotation
        }
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        takeShare(i);
        if (shared.length() > 0) { closeBrowser(); js("window.App&&App.shared()"); }
    }

    // ---------- results back to the screens ----------
    private void js(final String code) {
        ui.post(new Runnable() { public void run() { if (web != null) web.evaluateJavascript(code, null); } });
    }

    private void done(String id, JSONObject o) {
        results.put(id, o.toString());
        js("App.done(" + JSONObject.quote(id) + ")");
    }

    private void done(String id, Object... kv) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i + 1 < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); } catch (Exception e) { /* keys are constants */ }
        done(id, o);
    }

    // ---------- network ----------
    private static String https(String u) { return u.startsWith("http://") ? "https://" + u.substring(7) : u; }

    private HttpURLConnection open(String address, String referer, String accept) throws IOException {
        CookieManager jar = CookieManager.getInstance();
        String u = https(address);
        for (int hop = 0; hop < 8; hop++) {
            if (!u.startsWith("https://")) throw new IOException("Unsupported link");
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setConnectTimeout(12000);
            c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent", ua);
            c.setRequestProperty("Accept", accept);
            String cookies = jar.getCookie(u);
            if (cookies != null) c.setRequestProperty("Cookie", cookies);
            c.setRequestProperty("Accept-Language", "en-US,en;q=0.9,fr;q=0.8,pl;q=0.7");
            if (accept.startsWith("text")) c.setRequestProperty("Accept-Encoding", "gzip"); else c.setRequestProperty("Accept-Encoding", "identity");
            if (referer != null && referer.length() > 0) c.setRequestProperty("Referer", referer);
            int code = c.getResponseCode();
            for (Map.Entry<String, List<String>> h : c.getHeaderFields().entrySet())
                if ("Set-Cookie".equalsIgnoreCase(h.getKey())) for (String v : h.getValue()) jar.setCookie(u, v);
            if (code >= 300 && code < 400 && code != 304) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null) throw new IOException("Bad redirect");
                u = https(new URL(new URL(u), loc).toString());
                continue;
            }
            return c;
        }
        throw new IOException("Too many redirects");
    }

    private static final String PAGE = "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8", PICTURE = "image/webp,image/png,image/jpeg,image/*;q=0.8";

    private static byte[] read(HttpURLConnection c, int max) throws IOException {
        InputStream in = c.getResponseCode() >= 400 ? c.getErrorStream() : c.getInputStream();
        if (in == null) return new byte[0];
        if ("gzip".equalsIgnoreCase(c.getContentEncoding())) in = new GZIPInputStream(in);
        return drain(in, max);
    }

    private static byte[] drain(InputStream in, int max) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) {
                o.write(b, 0, n);
                if (o.size() > max) throw new IOException("Too large");
            }
            return o.toByteArray();
        } finally { in.close(); }
    }

    private static Charset charset(String type, byte[] body) {
        Pattern p = Pattern.compile("charset=[\"']?([\\w-]+)", Pattern.CASE_INSENSITIVE);
        try {
            Matcher m = p.matcher(type == null ? "" : type);
            if (m.find()) return Charset.forName(m.group(1));
            m = p.matcher(new String(body, 0, Math.min(body.length, 3000), "ISO-8859-1"));
            if (m.find()) return Charset.forName(m.group(1));
        } catch (Exception e) { /* unknown name: use UTF-8 */ }
        return UTF8;
    }

    // ---------- photos ----------
    private String storePhoto(byte[] raw) throws IOException {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(raw, 0, raw.length, o);
        if (o.outWidth < 60 || o.outHeight < 60) return "";
        o.inJustDecodeBounds = false;
        o.inSampleSize = 1;
        while (Math.min(o.outWidth, o.outHeight) / (o.inSampleSize * 2) >= 900 || (long) o.outWidth * o.outHeight / ((long) o.inSampleSize * o.inSampleSize) > MAX_PIXELS) o.inSampleSize *= 2;
        Bitmap b;
        try { b = BitmapFactory.decodeByteArray(raw, 0, raw.length, o); } catch (OutOfMemoryError e) { return ""; }
        if (b == null) return "";
        float k = 1100f / Math.max(b.getWidth(), b.getHeight());
        if (k < 1) b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * k)), Math.max(1, Math.round(b.getHeight() * k)), true);
        String name = "p" + Long.toString(System.currentTimeMillis(), 36) + Integer.toString((int) (Math.random() * 46000), 36) + ".jpg";
        OutputStream out = new FileOutputStream(new File(imgDir(), name));
        try { b.compress(Bitmap.CompressFormat.JPEG, 86, out); } finally { out.close(); }
        return name;
    }

    // ---------- video clips: kept in the cache only while a recipe is being read ----------
    private File clipDir() { File d = new File(getCacheDir(), "clips"); d.mkdirs(); return d; }

    private void clearClips() { File[] all = clipDir().listFiles(); if (all != null) for (File f : all) f.delete(); }

    private static String clipName(String ext) { return "v" + Long.toString(System.nanoTime(), 36).replace("-", "") + ext; }

    private static long pour(InputStream in, File to, long max) throws IOException {
        long n = 0;
        OutputStream o = new FileOutputStream(to);
        try {
            byte[] b = new byte[65536];
            int k;
            while ((k = in.read(b)) > 0) { n += k; if (n > max) throw new IOException("Too large"); o.write(b, 0, k); }
        } finally { o.close(); in.close(); }
        return n;
    }

    /** {has picture, has sound, seconds}; all zero when the file is not a video. */
    private static int[] inspect(File f) {
        int[] r = {0, 0, 0};
        MediaExtractor x = new MediaExtractor();
        try {
            x.setDataSource(f.getPath());
            for (int i = 0; i < x.getTrackCount(); i++) {
                MediaFormat m = x.getTrackFormat(i);
                String t = m.getString(MediaFormat.KEY_MIME);
                if (t == null) continue;
                if (t.startsWith("video/")) r[0] = 1;
                if (t.startsWith("audio/")) r[1] = 1;
                if (m.containsKey(MediaFormat.KEY_DURATION)) r[2] = Math.max(r[2], (int) (m.getLong(MediaFormat.KEY_DURATION) / 1000000));
            }
        } catch (Exception e) { /* not a video */ } finally { x.release(); }
        return r;
    }

    private String copyClip(Uri u) {
        if (!"content".equals(u.getScheme())) return "";
        clearClips();
        File f = new File(clipDir(), clipName(".mp4"));
        try {
            InputStream in = getContentResolver().openInputStream(u);
            if (in == null) return "";
            pour(in, f, MAX_VIDEO);
            if (inspect(f)[0] == 1) return f.getName();
        } catch (Exception e) { /* cannot be read */ }
        f.delete();
        return "";
    }

    /** Downloads the first link that is a complete video. Instagram may keep picture and sound in two files; then both are kept. */
    private JSONArray getClips(JSONArray urls, String referer, boolean photos) {
        clearClips();
        JSONArray out = new JSONArray();
        File picture = null, sound = null;
        int pictureSec = 0;
        for (int i = 0; i < urls.length() && out.length() < 12; i++) {
            HttpURLConnection c = null;
            File f = new File(clipDir(), clipName(".mp4"));
            try {
                c = open(urls.getString(i), referer, photos ? PICTURE : "*/*");
                if (c.getResponseCode() != 200) continue;
                String type = String.valueOf(c.getContentType());
                pour(c.getInputStream(), f, MAX_VIDEO);
                if (photos) {
                    File g = new File(clipDir(), clipName(type.contains("webp") ? ".webp" : type.contains("png") ? ".png" : ".jpg"));
                    if (type.startsWith("image/") && f.renameTo(g)) out.put(new JSONObject().put("name", g.getName()));
                    continue;
                }
                int[] k = inspect(f);
                if (k[0] == 1 && k[1] == 1) { out.put(new JSONObject().put("name", f.getName()).put("seconds", k[2])); return out; }
                if (k[0] == 1 && picture == null) { picture = f; pictureSec = k[2]; f = null; }
                else if (k[1] == 1 && sound == null) { File g = new File(clipDir(), clipName(".m4a")); if (f.renameTo(g)) sound = g; f = null; }
                if (picture != null && sound != null) break;
            } catch (Exception e) { /* try the next link */ } finally {
                if (c != null) c.disconnect();
                if (f != null && f.exists()) f.delete();
            }
        }
        try {
            if (picture != null) {
                out.put(new JSONObject().put("name", picture.getName()).put("seconds", pictureSec));
                if (sound != null) out.put(new JSONObject().put("name", sound.getName()).put("seconds", pictureSec));
            }
        } catch (Exception e) { /* constant keys */ }
        return out;
    }

    /** Notes the video files a page loads, so the recipe can be read from the video. */
    private static void noteMedia(List<String> media, Uri u) {
        String a = u.toString(), path = String.valueOf(u.getPath()), host = String.valueOf(u.getHost());
        if (!a.startsWith("https://") || host.contains("ttwstatic")) return;
        if (!(path.endsWith(".mp4") || a.contains("mime_type=video") || a.contains("mime_type=audio") || (host.contains("tiktok") && path.contains("/video/tos/")))) return;
        a = a.replaceAll("(?<=[?&])byte(?:start|end)=\\d+&?", "").replaceAll("[?&]$", "");
        synchronized (media) { if (media.size() < 20 && !media.contains(a)) media.add(a); }
    }

    private static JSONArray list(List<String> media) { synchronized (media) { return new JSONArray(media); } }

    private String key() { return getSharedPreferences("reader", MODE_PRIVATE).getString("key", ""); }

    // ---------- a second, separate web view for pages that need a real browser. It has no access to the app. ----------
    @SuppressLint("SetJavaScriptEnabled")
    private WebView outside() {
        WebView w = new WebView(this);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUserAgentString(ua);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        return w;
    }

    private void grab(final WebView w, final ValueCallback<String> cb) {
        w.evaluateJavascript("document.documentElement.outerHTML", new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                String h = "";
                try { Object o = new JSONTokener(v).nextValue(); if (o instanceof String) h = (String) o; } catch (Exception e) { /* empty page */ }
                cb.onReceiveValue(h);
            }
        });
    }

    private void renderPage(final String id, final String url) {
        final WebView w = outside();
        w.setVisibility(View.INVISIBLE);
        w.getSettings().setBlockNetworkImage(true);
        root.addView(w, 0, new FrameLayout.LayoutParams(-1, -1));
        final boolean[] over = {false};
        final List<String> media = new ArrayList<String>();
        final Runnable finish = new Runnable() {
            public void run() {
                if (over[0]) return;
                over[0] = true;
                final String at = w.getUrl();
                grab(w, new ValueCallback<String>() {
                    public void onReceiveValue(String h) {
                        done(id, "status", 200, "url", at == null ? url : at, "body", h, "media", list(media));
                        root.removeView(w);
                        w.destroy();
                    }
                });
            }
        };
        w.setWebViewClient(new WebViewClient() {
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String u) { return !u.startsWith("https://") && !u.startsWith("http://"); }
            @Override
            public void onPageFinished(final WebView v, String u) {
                ui.removeCallbacks(finish);
                ui.postDelayed(finish, 4200);
                ui.postDelayed(new Runnable() {
                    public void run() { if (!over[0]) v.evaluateJavascript("document.querySelectorAll('video').forEach(function(v){v.muted=true;v.preload='auto';try{var p=v.play();if(p)p.catch(function(){})}catch(e){}})", null); }
                }, 900);
            }
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { noteMedia(media, r.getUrl()); return null; }
        });
        ui.postDelayed(finish, 22000);
        w.loadUrl(https(url));
    }

    // ---------- visible page, for sites that want a tap or a sign-in first ----------
    private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    private TextView pill(String text, int bg, int fg) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextColor(fg);
        t.setTextSize(16);
        t.setGravity(Gravity.CENTER);
        t.setMinHeight(dp(52));
        t.setPadding(dp(18), 0, dp(18), 0);
        GradientDrawable d = new GradientDrawable();
        d.setColor(bg);
        d.setCornerRadius(dp(14));
        t.setBackground(d);
        t.setClickable(true);
        t.setFocusable(true);
        return t;
    }

    private static String siteName(String url) {
        String h = url == null ? null : Uri.parse(url).getHost();
        return h == null ? "Unknown site" : "You are on: " + h;
    }

    private void showBrowser(final String id, String url) {
        closeBrowser();
        browserId = id;
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setBackgroundColor(Color.WHITE);
        TextView tip = new TextView(this);
        tip.setText("If it is a video, let it play for a few seconds. If it is text, open all of it. Then press Get recipe.");
        tip.setTextColor(Color.parseColor("#2B292A"));
        tip.setTextSize(14);
        tip.setPadding(dp(18), dp(12), dp(18), dp(12));
        col.addView(tip, new LinearLayout.LayoutParams(-1, -2));
        final TextView site = new TextView(this);
        site.setTextColor(Color.parseColor("#2B292A"));
        site.setTextSize(15);
        site.setSingleLine(true);
        site.setEllipsize(TextUtils.TruncateAt.START); // the end of an address is the part that cannot be faked
        site.setBackgroundColor(Color.parseColor("#E6F6EA"));
        site.setPadding(dp(18), dp(9), dp(18), dp(9));
        site.setText(siteName(url));
        col.addView(site, new LinearLayout.LayoutParams(-1, -2));
        final WebView w = outside();
        browserWeb = w;
        final List<String> media = new ArrayList<String>();
        w.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView v, String u, Bitmap icon) { site.setText(siteName(u)); }
            @Override
            public void doUpdateVisitedHistory(WebView v, String u, boolean reload) { site.setText(siteName(u)); }
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { noteMedia(media, r.getUrl()); return null; }
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String u) { return !u.startsWith("https://") && !u.startsWith("http://"); }
        });
        col.addView(w, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout bar = new LinearLayout(this);
        bar.setPadding(dp(16), dp(10), dp(16), dp(14));
        TextView no = pill("Cancel", Color.parseColor("#EEF3EF"), Color.parseColor("#2B292A"));
        final TextView yes = pill("Get recipe", Color.parseColor("#93D8A2"), Color.parseColor("#2B292A"));
        LinearLayout.LayoutParams l1 = new LinearLayout.LayoutParams(0, -2, 1), l2 = new LinearLayout.LayoutParams(0, -2, 2);
        l2.leftMargin = dp(10);
        bar.addView(no, l1);
        bar.addView(yes, l2);
        col.addView(bar, new LinearLayout.LayoutParams(-1, -2));
        no.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { cancelBrowser(); } });
        yes.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                yes.setEnabled(false);
                final String at = w.getUrl();
                grab(w, new ValueCallback<String>() {
                    public void onReceiveValue(String h) { browserId = null; closeBrowser(); done(id, "status", 200, "url", at == null ? "" : at, "body", h, "media", list(media)); }
                });
            }
        });
        browser = col;
        root.addView(col, new FrameLayout.LayoutParams(-1, -1));
        w.loadUrl(https(url));
    }

    private void cancelBrowser() {
        String id = browserId;
        browserId = null;
        closeBrowser();
        if (id != null) done(id, "status", 0, "cancelled", true, "url", "", "body", "");
    }

    private void closeBrowser() {
        if (browser != null) { root.removeView(browser); browser = null; }
        if (browserWeb != null) { browserWeb.destroy(); browserWeb = null; }
    }

    @Override
    public void onBackPressed() {
        if (browser != null) {
            if (browserWeb.canGoBack()) browserWeb.goBack(); else cancelBrowser();
            return;
        }
        web.evaluateJavascript("window.App?App.back():false", new ValueCallback<String>() {
            public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    @Override
    protected void onDestroy() {
        closeBrowser();
        pool.shutdownNow();
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }

    // ---------- file pickers: photo, backup, restore ----------
    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        final Uri u = res == RESULT_OK && data != null ? data.getData() : null;
        if (req == REQ_PHOTO) {
            if (photoCb != null) photoCb.onReceiveValue(u == null ? null : new Uri[]{u});
            photoCb = null;
            return;
        }
        final String id = fileId;
        if (id == null) return;
        fileId = null;
        if (u == null) { done(id, "ok", false, "cancelled", true); return; }
        if (req == REQ_VIDEO) {
            pool.execute(new Runnable() { public void run() { done(id, "name", copyClip(u)); } });
            return;
        }
        if (req == REQ_EXPORT) {
            final String json = exportJson;
            exportJson = null;
            pool.execute(new Runnable() { public void run() { backup(id, u, json); } });
        } else if (req == REQ_IMPORT) {
            pool.execute(new Runnable() { public void run() { restore(id, u); } });
        }
    }

    private void backup(String id, Uri u, String json) {
        try {
            OutputStream raw = getContentResolver().openOutputStream(u);
            if (raw == null) throw new IOException("No file");
            ZipOutputStream z = new ZipOutputStream(raw);
            try {
                z.putNextEntry(new ZipEntry("recipes.json"));
                z.write(json.getBytes(UTF8));
                z.closeEntry();
                File[] all = imgDir().listFiles();
                if (all != null) for (File f : all) {
                    if (!json.contains(f.getName())) continue;
                    z.putNextEntry(new ZipEntry("img/" + f.getName()));
                    z.write(drain(new FileInputStream(f), MAX_IMG));
                    z.closeEntry();
                }
            } finally { z.close(); }
            done(id, "ok", true);
        } catch (Exception e) { done(id, "ok", false); }
    }

    private void restore(String id, Uri u) {
        try {
            InputStream raw = getContentResolver().openInputStream(u);
            if (raw == null) throw new IOException("No file");
            ZipInputStream z = new ZipInputStream(raw);
            String json = null;
            try {
                ZipEntry e;
                byte[] b = new byte[16384];
                long all = 0;
                while ((e = z.getNextEntry()) != null) {
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    int n;
                    while ((n = z.read(b)) > 0) { o.write(b, 0, n); all += n; if (o.size() > MAX_IMG || all > MAX_RESTORE) throw new IOException("Too large"); }
                    String name = e.getName();
                    if (name.equals("recipes.json")) json = new String(o.toByteArray(), UTF8);
                    else if (name.startsWith("img/") && IMG.matcher(name.substring(4)).matches()) {
                        File to = new File(imgDir(), name.substring(4));
                        BitmapFactory.Options p = new BitmapFactory.Options();
                        p.inJustDecodeBounds = true;
                        BitmapFactory.decodeByteArray(o.toByteArray(), 0, o.size(), p);
                        if (to.exists() || p.outWidth < 1) continue; // never replace a photo, and only take real pictures
                        FileOutputStream f = new FileOutputStream(to);
                        try { f.write(o.toByteArray()); } finally { f.close(); }
                    }
                }
            } finally { z.close(); }
            if (json == null) throw new IOException("Not a backup");
            done(id, "ok", true, "json", json);
        } catch (Exception e) { done(id, "ok", false); }
    }

    private void pick(final String id, final Intent i, final int code) {
        ui.post(new Runnable() {
            public void run() {
                fileId = id;
                try { startActivityForResult(i, code); } catch (ActivityNotFoundException e) { fileId = null; done(id, "ok", false); }
            }
        });
    }

    // ---------- what the screens can ask for ----------
    private final class Bridge {
        private final Object lock = new Object();
        private File file() { return new File(getFilesDir(), "recipes.json"); }

        @JavascriptInterface
        public String load() {
            synchronized (lock) {
                for (File f : new File[]{file(), new File(getFilesDir(), "recipes.bak")}) {
                    try {
                        if (f.exists()) { String s = new String(drain(new FileInputStream(f), 200 * 1024 * 1024), UTF8); new JSONObject(s); return s; }
                    } catch (Exception e) { /* damaged: try the previous copy */ }
                }
                return "";
            }
        }

        @JavascriptInterface
        public boolean save(String json) {
            synchronized (lock) {
                File tmp = new File(getFilesDir(), "recipes.tmp"), bak = new File(getFilesDir(), "recipes.bak");
                try {
                    FileOutputStream o = new FileOutputStream(tmp);
                    try { o.write(json.getBytes(UTF8)); o.getFD().sync(); } finally { o.close(); }
                    if (file().exists()) { bak.delete(); file().renameTo(bak); }
                    return tmp.renameTo(file());
                } catch (IOException e) { return false; }
            }
        }

        @JavascriptInterface
        public String take(String id) { String r = results.remove(id); return r == null ? "{}" : r; }

        @JavascriptInterface
        public String takeShared() { String s = shared; shared = ""; return s; }

        @JavascriptInterface
        public void fetch(final String id, final String url) {
            pool.execute(new Runnable() {
                public void run() {
                    HttpURLConnection c = null;
                    try {
                        c = open(url, null, PAGE);
                        byte[] b = read(c, MAX_PAGE);
                        done(id, "status", c.getResponseCode(), "url", c.getURL().toString(), "body", new String(b, charset(c.getContentType(), b)));
                    } catch (Exception e) {
                        done(id, "status", 0, "url", url, "body", "", "error", String.valueOf(e.getMessage()));
                    } finally { if (c != null) c.disconnect(); }
                }
            });
        }

        @JavascriptInterface
        public void render(final String id, final String url) { ui.post(new Runnable() { public void run() { renderPage(id, url); } }); }

        @JavascriptInterface
        public void browse(final String id, final String url) { ui.post(new Runnable() { public void run() { showBrowser(id, url); } }); }

        @JavascriptInterface
        public void photo(final String id, final String url, final String referer) {
            pool.execute(new Runnable() {
                public void run() {
                    HttpURLConnection c = null;
                    String name = "";
                    try {
                        c = open(url, referer, PICTURE);
                        if (c.getResponseCode() == 200) name = storePhoto(read(c, MAX_IMG));
                    } catch (Exception e) { /* no photo */ } finally { if (c != null) c.disconnect(); }
                    done(id, "name", name);
                }
            });
        }

        @JavascriptInterface
        public String photoData(String b64) { try { return storePhoto(Base64.decode(b64, Base64.DEFAULT)); } catch (Exception e) { return ""; } }

        @JavascriptInterface
        public void dropPhoto(String name) { if (name != null && IMG.matcher(name).matches()) new File(imgDir(), name).delete(); }

        @JavascriptInterface
        public String clip() {
            ClipboardManager m = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            ClipData d = m == null ? null : m.getPrimaryClip();
            if (d == null || d.getItemCount() == 0) return "";
            CharSequence t = d.getItemAt(0).coerceToText(MainActivity.this);
            return t == null ? "" : t.toString();
        }

        @JavascriptInterface
        public void openLink(String url) {
            if (!url.startsWith("https://") && !url.startsWith("http://")) return;
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (ActivityNotFoundException e) { js("App.toast('No app can open this link')"); }
        }

        @JavascriptInterface
        public void sendText(String text, boolean toClaude) {
            ClipboardManager m = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (toClaude && m != null) m.setPrimaryClip(ClipData.newPlainText("Recipe", text));
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, text);
            if (toClaude) {
                i.setPackage("com.anthropic.claude");
                try { startActivity(i); return; } catch (ActivityNotFoundException e) { i.setPackage(null); }
            }
            startActivity(Intent.createChooser(i, null));
        }

        @JavascriptInterface
        public void backup(String id, String json) {
            exportJson = json;
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("application/zip");
            i.putExtra(Intent.EXTRA_TITLE, "EatWell-backup.zip");
            pick(id, i, REQ_EXPORT);
        }

        @JavascriptInterface
        public void restore(String id) {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*");
            pick(id, i, REQ_IMPORT);
        }

        @JavascriptInterface
        public String takeVideo() { String s = sharedVideo; sharedVideo = ""; return s; }

        @JavascriptInterface
        public void pickVideo(String id) {
            Intent i = new Intent(Intent.ACTION_GET_CONTENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("video/*");
            pick(id, i, REQ_VIDEO);
        }

        @JavascriptInterface
        public void video(final String id, final String json) {
            pool.execute(new Runnable() {
                public void run() {
                    JSONArray files = new JSONArray();
                    try { JSONObject o = new JSONObject(json); files = getClips(o.getJSONArray("urls"), o.optString("referer"), o.optBoolean("photos")); } catch (Exception e) { /* none */ }
                    done(id, "files", files);
                }
            });
        }

        @JavascriptInterface
        public int seconds(String name) { return CLIP.matcher(name).matches() ? inspect(new File(clipDir(), name))[2] : 0; }

        @JavascriptInterface
        public String frame(String name, double second) {
            if (!CLIP.matcher(name).matches()) return "";
            File f = new File(clipDir(), name);
            MediaMetadataRetriever r = new MediaMetadataRetriever();
            try {
                if (!name.endsWith(".mp4")) return storePhoto(drain(new FileInputStream(f), MAX_IMG));
                r.setDataSource(f.getPath());
                Bitmap b = r.getFrameAtTime((long) (second * 1000000), MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                if (b == null) return "";
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.JPEG, 92, o);
                return storePhoto(o.toByteArray());
            } catch (Exception e) { return ""; } finally { try { r.release(); } catch (Exception e) { /* already closed */ } }
        }

        // The key is kept by the app itself. The screens can ask whether there is one, but never read it.
        @JavascriptInterface
        public boolean hasKey() { return key().length() > 0; }

        @JavascriptInterface
        public void dropKey() { getSharedPreferences("reader", MODE_PRIVATE).edit().clear().commit(); }

        /** Removes every sign-in, cookie and saved page from the sites opened inside the app. */
        @JavascriptInterface
        public void signOut() {
            ui.post(new Runnable() {
                public void run() {
                    CookieManager jar = CookieManager.getInstance();
                    jar.removeAllCookies(null);
                    jar.flush();
                    WebStorage.getInstance().deleteAllData();
                    if (web != null) web.clearCache(true);
                }
            });
        }

        /** Deletes the temporary copy of a video once its recipe is saved or thrown away. */
        @JavascriptInterface
        public void tidy() { pool.execute(new Runnable() { public void run() { clearClips(); } }); }

        @JavascriptInterface
        public void checkKey(final String id, final String key) {
            pool.execute(new Runnable() {
                public void run() {
                    try {
                        Gemini.Reply r = Gemini.models(key.trim());
                        if (r.status == 200) getSharedPreferences("reader", MODE_PRIVATE).edit().putString("key", key.trim()).commit();
                        done(id, "status", r.status, "body", r.body);
                    } catch (Exception e) { done(id, "status", 0, "body", ""); }
                }
            });
        }

        @JavascriptInterface
        public void gemini(final String id, final String model, final String body, final String files) {
            pool.execute(new Runnable() {
                public void run() {
                    try {
                        List<File> l = new ArrayList<File>();
                        JSONArray a = new JSONArray(files);
                        for (int i = 0; i < a.length(); i++) if (CLIP.matcher(a.getString(i)).matches()) l.add(new File(clipDir(), a.getString(i)));
                        if (!model.matches("[a-z0-9.-]{1,60}")) throw new IOException("Bad model name");
                        Gemini.Reply r = Gemini.ask(key(), model, body, l);
                        done(id, "status", r.status, "body", r.body);
                    } catch (Gemini.Refused e) { done(id, "status", e.reply.status, "body", e.reply.body);
                    } catch (Exception e) { done(id, "status", 0, "body", ""); }
                }
            });
        }

        @JavascriptInterface
        public void openGemini(String question) {
            ClipboardManager m = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (m != null) m.setPrimaryClip(ClipData.newPlainText("Recipe question", question));
            Intent i = getPackageManager().getLaunchIntentForPackage("com.google.android.apps.bard");
            if (i != null) { try { startActivity(i); return; } catch (ActivityNotFoundException e) { /* use the website */ } }
            openLink("https://gemini.google.com/app");
        }

        @JavascriptInterface
        public void awake(final boolean on) {
            ui.post(new Runnable() {
                public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void bars(final boolean dark) {
            ui.post(new Runnable() {
                public void run() {
                    int c = dark ? Color.parseColor("#2B292A") : Color.WHITE;
                    root.setBackgroundColor(c);
                    getWindow().setStatusBarColor(c);
                    getWindow().setNavigationBarColor(c);
                    int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? 0x10 : 0); // 0x10: light navigation bar
                    getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : light);
                }
            });
        }
    }
}
