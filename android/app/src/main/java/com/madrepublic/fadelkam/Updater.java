package com.madrepublic.fadelkam;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * تحديث التطبيق من جوه التطبيق نفسه.
 *
 * بيقرا version.json من آخر نسخة على GitHub، وبيقارن رقم النسخة بتاع التطبيق الحالي.
 * لو فيه أحدث: بينزّل الـ APK في كاش التطبيق وبيسلّمه لتطبيق التسطيب في الأندرويد.
 *
 * كل الاتصال بالشبكة بيحصل هنا في الجافا بس. الـ WebView نفسه لسه مقفول عن الشبكة
 * (setBlockNetworkLoads)، فالصفحة نفسها مش بتعمل أي اتصال.
 */
public class Updater {

    static final String VERSION_URL =
            "https://github.com/MAD-Republic/fadel-kam/releases/download/apk-latest/version.json";
    static final String APK_URL =
            "https://github.com/MAD-Republic/fadel-kam/releases/download/apk-latest/fadel-kam-debug.apk";

    private final MainActivity act;
    private final WebView web;
    private String apkUrl = APK_URL;

    Updater(MainActivity activity, WebView view) {
        act = activity;
        web = view;
    }

    /* ---------- اللي الـ JS بينده عليه ---------- */

    /** رقم النسخة اللي متسطّبة دلوقتي. */
    @JavascriptInterface
    public String version() {
        try {
            PackageInfo pi = act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
            JSONObject o = new JSONObject();
            o.put("versionCode", Build.VERSION.SDK_INT >= 28 ? (int) pi.getLongVersionCode() : pi.versionCode);
            o.put("versionName", pi.versionName == null ? "" : pi.versionName);
            return o.toString();
        } catch (Exception e) {
            return "{\"error\":\"version\"}";
        }
    }

    /** يشيّك على آخر نسخة، وبعدها بينده window.onUpdateCheck في الصفحة. */
    @JavascriptInterface
    public void check() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject latest = fetchJson(VERSION_URL + "?t=" + System.currentTimeMillis());
                    String url = latest.optString("apkUrl", "");
                    if (url != null && url.startsWith("https://")) { apkUrl = url; }
                    JSONObject out = new JSONObject();
                    out.put("ok", true);
                    out.put("latestVersionCode", latest.optInt("versionCode", 0));
                    out.put("latestVersionName", latest.optString("versionName", ""));
                    out.put("current", new JSONObject(version()));
                    post("onUpdateCheck", out.toString());
                } catch (Exception e) {
                    JSONObject out = new JSONObject();
                    try {
                        out.put("ok", false);
                        out.put("error", String.valueOf(e.getMessage()));
                    } catch (Exception ignored) { /* مش هيحصل */ }
                    post("onUpdateCheck", out.toString());
                }
            }
        }).start();
    }

    /** ينزّل الـ APK ويسلّمه لتطبيق التسطيب. بيطلب إذن التسطيب لحظة الضغط. */
    @JavascriptInterface
    public void install() {
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
                    // الإذن بيتطلب هنا بس، مش أول ما التطبيق يفتح
                    try {
                        Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + act.getPackageName()));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        act.startActivity(i);
                        post("onUpdateInstall", "{\"state\":\"permission\"}");
                    } catch (Exception e) {
                        post("onUpdateInstall", "{\"state\":\"error\",\"error\":\"permission\"}");
                    }
                    return;
                }
                post("onUpdateInstall", "{\"state\":\"downloading\"}");
                download();
            }
        });
    }

    /* ---------- التنزيل والتسطيب ---------- */

    private void download() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    File dir = new File(act.getCacheDir(), "updates");
                    if (!dir.exists() && !dir.mkdirs()) { throw new Exception("mkdir"); }
                    File out = new File(dir, "fadel-kam.apk");
                    if (out.exists() && !out.delete()) { throw new Exception("delete"); }

                    HttpURLConnection c = (HttpURLConnection) new URL(apkUrl).openConnection();
                    c.setInstanceFollowRedirects(true);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(60000);
                    c.setRequestProperty("Accept", "application/octet-stream");
                    c.connect();
                    int code = c.getResponseCode();
                    if (code != 200) { throw new Exception("HTTP " + code); }

                    long total = c.getContentLength();
                    long done = 0;
                    int lastPct = -1;

                    InputStream in = c.getInputStream();
                    FileOutputStream fos = new FileOutputStream(out);
                    try {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            fos.write(buf, 0, n);
                            done += n;
                            if (total > 0) {
                                int pct = (int) (done * 100 / total);
                                if (pct >= lastPct + 5) {
                                    lastPct = pct;
                                    post("onUpdateProgress", "{\"pct\":" + pct + "}");
                                }
                            }
                        }
                        fos.flush();
                    } finally {
                        try { fos.close(); } catch (Exception ignored) { /* مقفول خلاص */ }
                        try { in.close(); } catch (Exception ignored) { /* مقفول خلاص */ }
                        c.disconnect();
                    }

                    if (out.length() < 100000L) { throw new Exception("file too small"); }
                    post("onUpdateProgress", "{\"pct\":100}");

                    final File apk = out;
                    act.runOnUiThread(new Runnable() {
                        @Override
                        public void run() { installApk(apk); }
                    });
                } catch (Exception e) {
                    JSONObject o = new JSONObject();
                    try {
                        o.put("state", "error");
                        o.put("error", String.valueOf(e.getMessage()));
                    } catch (Exception ignored) { /* مش هيحصل */ }
                    post("onUpdateInstall", o.toString());
                }
            }
        }).start();
    }

    private void installApk(File apk) {
        try {
            Uri uri = FileProvider.getUriForFile(act, act.getPackageName() + ".fileprovider", apk);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            act.startActivity(i);
            post("onUpdateInstall", "{\"state\":\"installing\"}");
        } catch (Exception e) {
            JSONObject o = new JSONObject();
            try {
                o.put("state", "error");
                o.put("error", String.valueOf(e.getMessage()));
            } catch (Exception ignored) { /* مش هيحصل */ }
            post("onUpdateInstall", o.toString());
        }
    }

    /* ---------- أدوات ---------- */

    private JSONObject fetchJson(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("Accept", "application/json");
        c.connect();
        int code = c.getResponseCode();
        if (code != 200) { throw new Exception("HTTP " + code); }
        try {
            InputStream in = c.getInputStream();
            StringBuilder sb = new StringBuilder();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) { sb.append(new String(buf, 0, n, "UTF-8")); }
            in.close();
            return new JSONObject(sb.toString());
        } finally {
            c.disconnect();
        }
    }

    /** بينده دالة في الصفحة: window.<name>("<json>") */
    @SuppressLint("SetJavaScriptEnabled")
    private void post(final String name, final String json) {
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    String js = "window." + name + " && window." + name + "(" + JSONObject.quote(json) + ");";
                    web.evaluateJavascript(js, null);
                } catch (Exception ignored) {
                    // الصفحة ممكن تكون اتقفلت
                }
            }
        });
    }
}
