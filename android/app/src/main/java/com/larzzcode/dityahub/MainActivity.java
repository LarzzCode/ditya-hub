package com.larzzcode.dityahub;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private static final String HOST = "ditya-hub.wahidityagilar6.workers.dev";
    private static final String CHANNEL = "ditya_reminders";
    private static final String POLYFILL =
        "(function(){if(window.__dityaNotif)return;window.__dityaNotif=1;var N=window.DityaNative;if(!N)return;"
        + "function Notif(t,o){o=o||{};N.show(String(t),String(o.body||''),String(o.tag||''));}"
        + "Object.defineProperty(Notif,'permission',{get:function(){return N.permission();}});"
        + "Notif.requestPermission=function(cb){return new Promise(function(res){"
        + "var id='r'+Date.now();window.__dityaNotifCb=function(p){res(p);if(cb)cb(p);};N.request();});};"
        + "window.Notification=Notif;"
        + "if(window.ServiceWorkerRegistration){ServiceWorkerRegistration.prototype.showNotification=function(t,o){o=o||{};N.show(String(t),String(o.body||''),String(o.tag||''));return Promise.resolve();};}"
        + "})();";
    private WebView web;

    public class Bridge {
        @JavascriptInterface
        public String permission() {
            if (Build.VERSION.SDK_INT < 33) return "granted";
            return checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
                ? "granted" : "default";
        }

        @JavascriptInterface
        public void request() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 7);
                } else {
                    reply("granted");
                }
            });
        }

        @JavascriptInterface
        public void show(String title, String body, String tag) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Pengingat Ditya Hub", NotificationManager.IMPORTANCE_HIGH));
                b = new Notification.Builder(MainActivity.this, CHANNEL);
            } else {
                b = new Notification.Builder(MainActivity.this);
            }
            PendingIntent pi = PendingIntent.getActivity(MainActivity.this, 0,
                new Intent(MainActivity.this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            b.setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle(title).setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body)).setAutoCancel(true).setContentIntent(pi);
            nm.notify(tag.isEmpty() ? (int) System.currentTimeMillis() : tag.hashCode(), b.build());
        }
    }

    private void reply(String p) {
        web.evaluateJavascript("if(window.__dityaNotifCb)window.__dityaNotifCb('" + p + "')", null);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        reply(ok ? "granted" : "denied");
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.parseColor("#080B14"));
        getWindow().setNavigationBarColor(Color.parseColor("#080B14"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#080B14"));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        web.addJavascriptInterface(new Bridge(), "DityaNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, u));
                return true;
            }

            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap f) {
                v.evaluateJavascript(POLYFILL, null);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                v.evaluateJavascript(POLYFILL, null);
            }
        });
        if (state != null) web.restoreState(state);
        else web.loadUrl("https://" + HOST + "/");
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
