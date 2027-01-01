package com.larzzcode.dityahub;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.widget.Toast;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;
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
    private static final String UPDATE_BASE = "https://github.com/LarzzCode/ditya-hub/releases/download/apk-latest/";
    private WebView web;
    private boolean updating = false;

    private String fetchText(String u) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(15000);
        try (InputStream in = c.getInputStream()) {
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[4096];
            int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toString("UTF-8");
        }
    }

    private void toast(String m) {
        runOnUiThread(() -> Toast.makeText(this, m, Toast.LENGTH_LONG).show());
    }

    private void checkForUpdate(boolean manual) {
        new Thread(() -> {
            try {
                JSONObject v = new JSONObject(fetchText(UPDATE_BASE + "version.json"));
                int remote = v.getInt("versionCode");
                int local = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
                if (remote > local) {
                    String name = v.optString("versionName", "baru");
                    runOnUiThread(() -> new AlertDialog.Builder(this)
                        .setTitle("Pembaruan tersedia")
                        .setMessage("Ditya Hub versi " + name + " siap dipasang. Perbarui sekarang?")
                        .setPositiveButton("Perbarui", (d, w) -> downloadAndInstall())
                        .setNegativeButton("Nanti", null).show());
                } else if (manual) {
                    toast("Aplikasi sudah versi terbaru.");
                }
            } catch (Exception e) {
                if (manual) toast("Gagal memeriksa pembaruan.");
            }
        }).start();
    }

    private void downloadAndInstall() {
        if (updating) return;
        updating = true;
        toast("Mengunduh pembaruan...");
        new Thread(() -> {
            try {
                PackageInstaller pi = getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                int id = pi.createSession(p);
                PackageInstaller.Session s = pi.openSession(id);
                HttpURLConnection c = (HttpURLConnection) new URL(UPDATE_BASE + "DityaHub.apk").openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                try (InputStream in = c.getInputStream(); OutputStream out = s.openWrite("DityaHub.apk", 0, -1)) {
                    byte[] b = new byte[65536];
                    int n;
                    while ((n = in.read(b)) > 0) out.write(b, 0, n);
                    s.fsync(out);
                }
                Intent cb = new Intent("com.larzzcode.dityahub.INSTALL_RESULT").setPackage(getPackageName());
                PendingIntent pend = PendingIntent.getBroadcast(this, id, cb, PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                s.commit(pend.getIntentSender());
            } catch (Exception e) {
                updating = false;
                toast("Gagal mengunduh pembaruan.");
            }
        }).start();
    }

    private final BroadcastReceiver installResult = new BroadcastReceiver() {
        @Override
        public void onReceive(Context ctx, Intent i) {
            int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -1);
            if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm != null) startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else if (st != PackageInstaller.STATUS_SUCCESS) {
                updating = false;
                toast("Pemasangan dibatalkan atau gagal.");
            }
        }
    };

    public class Bridge {
        @JavascriptInterface
        public void checkUpdate() {
            checkForUpdate(true);
        }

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
        IntentFilter f = new IntentFilter("com.larzzcode.dityahub.INSTALL_RESULT");
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(installResult, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(installResult, f);
        checkForUpdate(false);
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
