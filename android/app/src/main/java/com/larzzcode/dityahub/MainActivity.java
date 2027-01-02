package com.larzzcode.dityahub;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String HOST = "ditya-hub.wahidityagilar6.workers.dev";
    private static final String UPDATE_BASE = "https://github.com/LarzzCode/ditya-hub/releases/download/apk-latest/";
    private static final String INSTALL_ACTION = "com.larzzcode.dityahub.INSTALL_RESULT";

    private static final String POLYFILL =
        "(function(){if(window.__dityaNotif)return;window.__dityaNotif=1;var N=window.DityaNative;if(!N)return;"
        + "function Notif(t,o){o=o||{};N.show(String(t),String(o.body||''),String(o.tag||''),String((o.data&&o.data.url)||''));}"
        + "Object.defineProperty(Notif,'permission',{get:function(){return N.permission();}});"
        + "Notif.requestPermission=function(cb){return new Promise(function(res){"
        + "window.__dityaNotifCb=function(p){res(p);if(cb)cb(p);};N.request();});};"
        + "window.Notification=Notif;"
        + "if(window.ServiceWorkerRegistration){ServiceWorkerRegistration.prototype.showNotification=function(t,o){o=o||{};N.show(String(t),String(o.body||''),String(o.tag||''),String((o.data&&o.data.url)||''));return Promise.resolve();};}"
        + "})();";

    private FrameLayout rootLayout;
    private WebView web;
    private LinearLayout offlineOverlay;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean updating = false;
    private boolean tempKeepAwake = false;
    private boolean receiversRegistered = false;
    private String pendingTargetPath = null;

    private final Runnable retryLoadRunnable = new Runnable() {
        @Override
        public void run() {
            if (offlineOverlay != null && offlineOverlay.getVisibility() == View.VISIBLE && isNetworkConnected()) {
                hideOfflineOverlay();
                loadDashboardPath(pendingTargetPath != null ? pendingTargetPath : "/");
            }
        }
    };

    private boolean isNetworkConnected() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            NetworkInfo ni = cm.getActiveNetworkInfo();
            return ni != null && ni.isConnected();
        } catch (Exception e) {
            return true;
        }
    }

    private boolean isChargingNow() {
        try {
            IntentFilter f = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
            Intent status = registerReceiver(null, f);
            if (status == null) return false;
            int plugged = status.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
            return plugged != 0;
        } catch (Exception e) {
            return false;
        }
    }

    private void applyKeepScreenOnFlag() {
        runOnUiThread(() -> {
            String mode = NotifHelper.prefs(this).getString(NotifHelper.KEY_KEEP_AWAKE, "charging");
            boolean keepOn = tempKeepAwake
                || "always".equals(mode)
                || ("charging".equals(mode) && isChargingNow());
            if (keepOn) {
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
    }

    private String fetchText(String u) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(15000);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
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
                        .setNegativeButton("Nanti", null)
                        .show());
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
                Intent cb = new Intent(INSTALL_ACTION).setPackage(getPackageName());
                PendingIntent pend = PendingIntent.getBroadcast(
                    this,
                    id,
                    cb,
                    PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                );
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

    private final BroadcastReceiver realtimeReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context ctx, Intent i) {
            String evJson = i.getStringExtra("event_json");
            if (evJson == null || evJson.isEmpty() || web == null) return;
            final String jsArg = JSONObject.quote(evJson);
            runOnUiThread(() -> {
                if (web != null) {
                    web.evaluateJavascript(
                        "if(window.__onDityaRealtimeEvent){try{window.__onDityaRealtimeEvent(" + jsArg + ");}catch(e){}}",
                        null
                    );
                }
            });
        }
    };

    private final BroadcastReceiver powerReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context ctx, Intent i) {
            applyKeepScreenOnFlag();
        }
    };

    private final BroadcastReceiver netReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context ctx, Intent i) {
            if (offlineOverlay != null && offlineOverlay.getVisibility() == View.VISIBLE && isNetworkConnected()) {
                handler.removeCallbacks(retryLoadRunnable);
                handler.postDelayed(retryLoadRunnable, 800L);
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
            show(title, body, tag, "/#home");
        }

        @JavascriptInterface
        public void show(String title, String body, String tag, String targetPath) {
            NotifHelper.showAlert(MainActivity.this, title, body, tag, targetPath);
        }

        @JavascriptInterface
        public String getDeviceModel() {
            String mfg = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.trim();
            String mdl = Build.MODEL == null ? "" : Build.MODEL.trim();
            if (mdl.toUpperCase().contains("SM-J260")) {
                return "Samsung Galaxy J2 Core (" + mdl + ")";
            }
            String combined = (mfg + " " + mdl).trim();
            return combined.isEmpty() ? "Android Dashboard" : combined;
        }

        @JavascriptInterface
        public String getKeepAwakeMode() {
            return NotifHelper.prefs(MainActivity.this).getString(NotifHelper.KEY_KEEP_AWAKE, "charging");
        }

        @JavascriptInterface
        public void setKeepAwakeMode(String mode) {
            String safe = ("always".equals(mode) || "off".equals(mode)) ? mode : "charging";
            NotifHelper.prefs(MainActivity.this).edit().putString(NotifHelper.KEY_KEEP_AWAKE, safe).apply();
            applyKeepScreenOnFlag();
        }

        @JavascriptInterface
        public void setKeepScreenOn(boolean active) {
            tempKeepAwake = active;
            applyKeepScreenOnFlag();
        }

        @JavascriptInterface
        public boolean isBatteryOptIgnored() {
            if (Build.VERSION.SDK_INT < 23) return true;
            try {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void requestIgnoreBatteryOpt() {
            if (Build.VERSION.SDK_INT < 23) {
                toast("Optimasi baterai tidak diperlukan di versi Android ini.");
                return;
            }
            runOnUiThread(() -> {
                try {
                    if (isBatteryOptIgnored()) {
                        toast("Ditya Hub sudah bebas dari pembatasan baterai.");
                        return;
                    }
                    Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    intent.setData(Uri.parse("package:" + getPackageName()));
                    startActivity(intent);
                } catch (Exception e) {
                    try {
                        startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                    } catch (Exception ignored) {
                        toast("Buka Pengaturan Baterai lalu kecualikan Ditya Hub.");
                    }
                }
            });
        }

        @JavascriptInterface
        public String getServiceStatus() {
            try {
                SharedPreferences sp = NotifHelper.prefs(MainActivity.this);
                PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                JSONObject o = new JSONObject();
                o.put("running", sp.getBoolean(NotifHelper.KEY_SERVICE_RUNNING, true));
                o.put("lastPollMs", sp.getLong(NotifHelper.KEY_LAST_POLL_MS, 0L));
                o.put("keepAwakeMode", sp.getString(NotifHelper.KEY_KEEP_AWAKE, "charging"));
                o.put("batteryOptIgnored", isBatteryOptIgnored());
                o.put("versionName", pi.versionName == null ? "" : pi.versionName);
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void syncLocalContext(String json) {
            try {
                JSONObject o = new JSONObject(json);
                SharedPreferences.Editor ed = NotifHelper.prefs(MainActivity.this).edit();
                if (o.has("todayShift")) ed.putString(NotifHelper.KEY_TODAY_SHIFT, o.optString("todayShift", ""));
                if (o.has("tomorrowShift")) ed.putString(NotifHelper.KEY_TOMORROW_SHIFT, o.optString("tomorrowShift", ""));
                if (o.has("remindersEnabled")) ed.putBoolean(NotifHelper.KEY_REMINDERS_ENABLED, o.optBoolean("remindersEnabled", true));
                JSONObject quran = o.optJSONObject("quranToday");
                if (quran != null) ed.putString(NotifHelper.KEY_QURAN_JSON, quran.toString());
                ed.apply();
            } catch (Exception ignored) {
            }
        }
    }

    private void reply(String p) {
        if (web != null) {
            web.evaluateJavascript("if(window.__dityaNotifCb)window.__dityaNotifCb('" + p + "')", null);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        reply(ok ? "granted" : "denied");
    }

    private LinearLayout buildOfflineOverlay() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.parseColor("#080B14"));
        box.setPadding(48, 48, 48, 48);
        box.setVisibility(View.GONE);

        TextView title = new TextView(this);
        title.setText("Koneksi Terputus");
        title.setTextColor(Color.parseColor("#F4F6FF"));
        title.setTextSize(20f);
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Dashboard Ditya Hub akan memuat ulang otomatis saat jaringan kembali tersambung.");
        sub.setTextColor(Color.parseColor("#A9B8DC"));
        sub.setTextSize(14f);
        sub.setGravity(Gravity.CENTER);
        sub.setPadding(0, 16, 0, 32);
        box.addView(sub);

        Button retry = new Button(this);
        retry.setText("Muat Ulang Sekarang");
        retry.setBackgroundColor(Color.parseColor("#2563EB"));
        retry.setTextColor(Color.WHITE);
        retry.setOnClickListener(v -> {
            hideOfflineOverlay();
            loadDashboardPath(pendingTargetPath != null ? pendingTargetPath : "/");
        });
        box.addView(retry);
        return box;
    }

    private void showOfflineOverlay() {
        runOnUiThread(() -> {
            if (offlineOverlay != null) {
                offlineOverlay.setVisibility(View.VISIBLE);
            }
            handler.removeCallbacks(retryLoadRunnable);
            handler.postDelayed(retryLoadRunnable, 8000L);
        });
    }

    private void hideOfflineOverlay() {
        runOnUiThread(() -> {
            if (offlineOverlay != null) {
                offlineOverlay.setVisibility(View.GONE);
            }
        });
    }

    private WebView createConfiguredWebView() {
        WebView w = new WebView(this);
        w.setBackgroundColor(Color.parseColor("#080B14"));
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        w.addJavascriptInterface(new Bridge(), "DityaNative");
        w.setWebChromeClient(new WebChromeClient());
        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public void onPageStarted(WebView v, String url, Bitmap f) {
                v.evaluateJavascript(POLYFILL, null);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                v.evaluateJavascript(POLYFILL, null);
                hideOfflineOverlay();
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req != null && req.isForMainFrame()) {
                    showOfflineOverlay();
                }
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                // Recover gracefully under Samsung J2 Core 1 GB RAM pressure
                runOnUiThread(() -> recreateWebView(pendingTargetPath != null ? pendingTargetPath : "/"));
                return true;
            }
        });
        return w;
    }

    private void recreateWebView(String path) {
        if (rootLayout == null) return;
        if (web != null) {
            try {
                rootLayout.removeView(web);
                web.destroy();
            } catch (Exception ignored) {
            }
        }
        web = createConfiguredWebView();
        rootLayout.addView(web, 0, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));
        loadDashboardPath(path);
    }

    private void loadDashboardPath(String path) {
        String safePath = (path != null && path.startsWith("/")) ? path : "/";
        pendingTargetPath = safePath;
        if (web != null) {
            web.loadUrl("https://" + HOST + safePath);
        }
    }

    private void handleLaunchIntent(Intent intent, boolean allowLoad) {
        if (intent == null) return;
        String targetPath = intent.getStringExtra("target_path");
        if (targetPath != null && targetPath.startsWith("/")) {
            pendingTargetPath = targetPath;
            if (allowLoad) {
                loadDashboardPath(targetPath);
            }
        }
    }

    private void registerAllReceivers() {
        if (receiversRegistered) return;
        IntentFilter installFilter = new IntentFilter(INSTALL_ACTION);
        IntentFilter realtimeFilter = new IntentFilter(DashboardService.ACTION_REALTIME_EVENT);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(installResult, installFilter, Context.RECEIVER_NOT_EXPORTED);
            registerReceiver(realtimeReceiver, realtimeFilter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(installResult, installFilter);
            registerReceiver(realtimeReceiver, realtimeFilter);
        }
        IntentFilter powerFilter = new IntentFilter();
        powerFilter.addAction(Intent.ACTION_POWER_CONNECTED);
        powerFilter.addAction(Intent.ACTION_POWER_DISCONNECTED);
        registerReceiver(powerReceiver, powerFilter);

        IntentFilter netFilter = new IntentFilter(ConnectivityManager.CONNECTIVITY_ACTION);
        registerReceiver(netReceiver, netFilter);
        receiversRegistered = true;
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.parseColor("#080B14"));
        getWindow().setNavigationBarColor(Color.parseColor("#080B14"));

        NotifHelper.ensureChannels(this);
        DashboardService.ensureStarted(this);

        rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(Color.parseColor("#080B14"));
        web = createConfiguredWebView();
        rootLayout.addView(web, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));
        offlineOverlay = buildOfflineOverlay();
        rootLayout.addView(offlineOverlay, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));
        setContentView(rootLayout);

        registerAllReceivers();
        applyKeepScreenOnFlag();
        checkForUpdate(false);

        handleLaunchIntent(getIntent(), false);
        if (pendingTargetPath != null) {
            loadDashboardPath(pendingTargetPath);
        } else if (state != null) {
            web.restoreState(state);
        } else {
            loadDashboardPath("/");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleLaunchIntent(intent, true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyKeepScreenOnFlag();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(retryLoadRunnable);
        if (receiversRegistered) {
            try { unregisterReceiver(installResult); } catch (Exception ignored) {}
            try { unregisterReceiver(realtimeReceiver); } catch (Exception ignored) {}
            try { unregisterReceiver(powerReceiver); } catch (Exception ignored) {}
            try { unregisterReceiver(netReceiver); } catch (Exception ignored) {}
            receiversRegistered = false;
        }
        if (web != null) {
            try { web.destroy(); } catch (Exception ignored) {}
        }
        super.onDestroy();
    }
}
