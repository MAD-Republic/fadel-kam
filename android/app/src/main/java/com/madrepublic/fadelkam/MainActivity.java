package com.madrepublic.fadelkam;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

/**
 * غلاف بسيط حول تطبيق الويب «فاضل كام».
 * الملفات بتتقدّم من جوه الـ APK عبر https://appassets.androidplatform.net/ ،
 * فالتطبيق شغال أوفلاين بالكامل. الاتصال بالشبكة الوحيد اللي في التطبيق هو
 * فحص التحديث اللي بيحصل في جافا (Updater)، والـ WebView نفسه لسه مقفول عن الشبكة.
 */
public class MainActivity extends Activity {

    private static final String HOME = "https://appassets.androidplatform.net/assets/www/index.html";
    private static final String ASSET_HOST = "appassets.androidplatform.net";

    private WebView web;
    private WebViewAssetLoader loader;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0b0d10"));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setDatabaseEnabled(true);
        try {
            // الصفحة نفسها مش بتعمل أي اتصال بالشبكة؛ فحص التحديث بيتعمل في جافا.
            s.setBlockNetworkLoads(true);
        } catch (SecurityException ignored) {
            // لو الصلاحية مش موجودة في نسخة قديمة، الـ blockNetworkLoads محتاج الصلاحية غايبة.
        }

        // واجهة جافا اللي بتشيّك على التحديث وتسطّبه
        web.addJavascriptInterface(new Updater(this, web), "AndroidUpdater");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (ASSET_HOST.equals(url.getHost())) {
                    return false; // جوّه التطبيق
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (Exception ignored) {
                    // مفيش تطبيق يقدر يفتح اللينك
                }
                return true;
            }
        });

        setContentView(web);

        if (state != null) {
            web.restoreState(state);
        } else {
            web.loadUrl(HOME);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
