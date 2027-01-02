package com.larzzcode.dityahub;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.BatteryManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONObject;

public class DashboardService extends Service {
    public static final String ACTION_REALTIME_EVENT = "com.larzzcode.dityahub.REALTIME_EVENT";
    public static final String ACTION_KEEPALIVE_TICK = "com.larzzcode.dityahub.KEEPALIVE_TICK";
    private static final String FEED_URL = "https://ditya-hub.wahidityagilar6.workers.dev/api/realtime-feed";
    private static final long BOOTSTRAP_INTERVAL_MS = 30L * 60L * 1000L;
    private static final long SELF_HEAL_INTERVAL_MS = 15L * 60L * 1000L;

    private volatile boolean running = false;
    private Thread workerThread;

    public static void ensureStarted(Context ctx) {
        Intent intent = new Intent(ctx, DashboardService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                ctx.startForegroundService(intent);
            } else {
                ctx.startService(intent);
            }
        } catch (Exception ignored) {
            // Avoid crash if system temporarily blocks background start
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        promoteForeground("Memantau notifikasi realtime 24/7.");
        scheduleSelfHealAlarm();
        startWorkerLoop();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        promoteForeground("Memantau notifikasi realtime 24/7.");
        scheduleSelfHealAlarm();
        startWorkerLoop();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        NotifHelper.prefs(this).edit().putBoolean(NotifHelper.KEY_SERVICE_RUNNING, false).apply();
        if (workerThread != null) {
            workerThread.interrupt();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void promoteForeground(String text) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(
                    NotifHelper.FG_NOTIFICATION_ID,
                    NotifHelper.buildForegroundNotification(this, text),
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                );
            } else {
                startForeground(
                    NotifHelper.FG_NOTIFICATION_ID,
                    NotifHelper.buildForegroundNotification(this, text)
                );
            }
            NotifHelper.prefs(this).edit().putBoolean(NotifHelper.KEY_SERVICE_RUNNING, true).apply();
        } catch (Exception ignored) {
            // Keep running safely if notification manager is constrained
        }
    }

    private void scheduleSelfHealAlarm() {
        try {
            AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(this, BootReceiver.class).setAction(ACTION_KEEPALIVE_TICK);
            PendingIntent pi = PendingIntent.getBroadcast(
                this,
                9002,
                intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );
            long triggerAt = SystemClock.elapsedRealtime() + SELF_HEAL_INTERVAL_MS;
            if (Build.VERSION.SDK_INT >= 23) {
                am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
        } catch (Exception ignored) {
            // Fallback gracefully if exact alarm permission is unavailable
        }
    }

    private boolean isInteractiveOrCharging() {
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null && pm.isInteractive()) return true;
        } catch (Exception ignored) {
        }
        try {
            BatteryManager bm = (BatteryManager) getSystemService(BATTERY_SERVICE);
            if (bm != null && bm.isCharging()) return true;
        } catch (Exception ignored) {
        }
        return false;
    }

    private void startWorkerLoop() {
        if (running && workerThread != null && workerThread.isAlive()) return;
        running = true;
        workerThread = new Thread(() -> {
            while (running && !Thread.currentThread().isInterrupted()) {
                pollOnce();
                try {
                    PrayerAndShiftAlarmEngine.tick(DashboardService.this);
                } catch (Exception ignored) {
                }
                long delayMs = isInteractiveOrCharging() ? 15000L : 30000L;
                try {
                    Thread.sleep(delayMs);
                } catch (InterruptedException e) {
                    if (!running) break;
                }
            }
        }, "DityaRealtimeLoop");
        workerThread.start();
    }

    private void pollOnce() {
        PowerManager.WakeLock wl = null;
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) {
                wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "dityahub:realtimePoll");
                wl.setReferenceCounted(false);
                wl.acquire(4000L);
            }
            SharedPreferences sp = NotifHelper.prefs(this);
            long lastSeq = sp.getLong(NotifHelper.KEY_LAST_SEQ, 0L);
            long lastBootstrap = sp.getLong(NotifHelper.KEY_LAST_BOOTSTRAP_MS, 0L);
            long now = System.currentTimeMillis();
            boolean needBootstrap = (lastSeq == 0L) || (now - lastBootstrap >= BOOTSTRAP_INTERVAL_MS);

            String urlStr = FEED_URL + "?since=" + lastSeq + (needBootstrap ? "&bootstrap=1" : "");
            HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Accept", "application/json");
            conn.setUseCaches(false);

            int status = conn.getResponseCode();
            if (status >= 200 && status < 300) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                try (InputStream in = conn.getInputStream()) {
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                    }
                }
                JSONObject json = new JSONObject(out.toString("UTF-8"));
                SharedPreferences.Editor ed = sp.edit();
                ed.putLong(NotifHelper.KEY_LAST_POLL_MS, now);

                long remoteLastSeq = json.optLong("lastSeq", lastSeq);
                if (remoteLastSeq > lastSeq) {
                    ed.putLong(NotifHelper.KEY_LAST_SEQ, remoteLastSeq);
                }

                JSONObject schedule = json.optJSONObject("schedule");
                if (schedule != null) {
                    ed.putLong(NotifHelper.KEY_LAST_BOOTSTRAP_MS, now);
                    ed.putString(NotifHelper.KEY_TODAY_SHIFT, schedule.optString("todayShift", ""));
                    ed.putString(NotifHelper.KEY_TOMORROW_SHIFT, schedule.optString("tomorrowShift", ""));
                    JSONObject quran = schedule.optJSONObject("quranToday");
                    if (quran != null) {
                        ed.putString(NotifHelper.KEY_QURAN_JSON, quran.toString());
                    }
                }
                ed.apply();

                JSONArray events = json.optJSONArray("events");
                if (events != null) {
                    for (int i = 0; i < events.length(); i++) {
                        JSONObject ev = events.optJSONObject(i);
                        if (ev == null) continue;
                        String id = ev.optString("id", "rt-" + ev.optLong("seq", now));
                        String title = ev.optString("title", "Notifikasi Ditya Hub");
                        String body = ev.optString("body", "");
                        String targetPath = ev.optString("targetPath", "/#home");

                        NotifHelper.showAlert(this, title, body, "rt:" + id, targetPath);

                        Intent broadcast = new Intent(ACTION_REALTIME_EVENT)
                            .setPackage(getPackageName())
                            .putExtra("event_json", ev.toString());
                        sendBroadcast(broadcast);
                    }
                }
            }
            conn.disconnect();
        } catch (Exception ignored) {
            // Keep service alive cleanly on transient network drops
        } finally {
            if (wl != null && wl.isHeld()) {
                try {
                    wl.release();
                } catch (Exception ignored) {
                }
            }
        }
    }
}
