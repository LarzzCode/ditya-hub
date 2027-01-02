package com.larzzcode.dityahub;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.media.RingtoneManager;
import android.os.Build;
import org.json.JSONArray;

public final class NotifHelper {
    public static final String PREFS_NAME = "ditya_notif_store";
    public static final String KEY_DEDUP_RING = "dedup_ring_v1";
    public static final String KEY_LAST_SEQ = "last_seq_v1";
    public static final String KEY_LAST_POLL_MS = "last_poll_ms_v1";
    public static final String KEY_SERVICE_RUNNING = "service_running_v1";
    public static final String KEY_KEEP_AWAKE = "keep_awake_mode_v1";
    public static final String KEY_TODAY_SHIFT = "today_shift_v1";
    public static final String KEY_TOMORROW_SHIFT = "tomorrow_shift_v1";
    public static final String KEY_REMINDERS_ENABLED = "reminders_enabled_v1";
    public static final String KEY_QURAN_JSON = "quran_today_json_v1";
    public static final String KEY_LAST_BOOTSTRAP_MS = "last_bootstrap_ms_v1";

    public static final String CHANNEL_HIGH = "ditya_realtime_high";
    public static final String CHANNEL_FG = "ditya_dashboard_fg";
    public static final int FG_NOTIFICATION_ID = 9001;

    private static final int MAX_DEDUP_KEYS = 220;

    private NotifHelper() {}

    public static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel high = new NotificationChannel(
            CHANNEL_HIGH,
            "Notifikasi Realtime Ditya Hub",
            NotificationManager.IMPORTANCE_HIGH
        );
        high.setDescription("Peringatan realtime Ditya Drop, Keuangan, Adzan, Shift, Keamanan, dan Uptime.");
        high.enableVibration(true);
        high.setVibrationPattern(new long[] { 0, 220, 120, 260 });
        high.enableLights(true);
        high.setLightColor(Color.parseColor("#2563EB"));
        high.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(high);

        NotificationChannel fg = new NotificationChannel(
            CHANNEL_FG,
            "Status Dashboard Latar Belakang",
            NotificationManager.IMPORTANCE_LOW
        );
        fg.setDescription("Menjaga koneksi notifikasi realtime 24/7 aktif di latar belakang.");
        fg.setShowBadge(false);
        fg.enableVibration(false);
        fg.setSound(null, null);
        nm.createNotificationChannel(fg);
    }

    public static synchronized boolean shouldNotifyAndMark(Context ctx, String key) {
        if (key == null || key.trim().isEmpty()) return true;
        String cleanKey = key.trim();
        SharedPreferences sp = prefs(ctx);
        JSONArray arr;
        try {
            String raw = sp.getString(KEY_DEDUP_RING, "[]");
            arr = new JSONArray(raw);
        } catch (Exception e) {
            arr = new JSONArray();
        }
        for (int i = 0; i < arr.length(); i++) {
            if (cleanKey.equals(arr.optString(i))) {
                return false;
            }
        }
        arr.put(cleanKey);
        JSONArray trimmed;
        if (arr.length() > MAX_DEDUP_KEYS) {
            trimmed = new JSONArray();
            for (int i = arr.length() - MAX_DEDUP_KEYS; i < arr.length(); i++) {
                trimmed.put(arr.optString(i));
            }
        } else {
            trimmed = arr;
        }
        sp.edit().putString(KEY_DEDUP_RING, trimmed.toString()).apply();
        return true;
    }

    public static Notification buildForegroundNotification(Context ctx, String statusText) {
        ensureChannels(ctx);
        Intent openIntent = new Intent(ctx, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            ctx,
            FG_NOTIFICATION_ID,
            openIntent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(ctx, CHANNEL_FG)
            : new Notification.Builder(ctx).setPriority(Notification.PRIORITY_LOW);
        return b
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle("Dashboard Ditya Hub Aktif")
            .setContentText(statusText == null || statusText.isEmpty()
                ? "Memantau notifikasi realtime 24/7."
                : statusText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(pi)
            .build();
    }

    public static void showAlert(
        Context ctx,
        String title,
        String body,
        String dedupKey,
        String targetPath
    ) {
        if (dedupKey != null && !dedupKey.isEmpty()) {
            if (!shouldNotifyAndMark(ctx, dedupKey)) {
                return;
            }
        }
        ensureChannels(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent openIntent = new Intent(ctx, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (targetPath != null && targetPath.startsWith("/")) {
            openIntent.putExtra("target_path", targetPath);
        }
        int notifId = (dedupKey == null || dedupKey.isEmpty())
            ? (int) (System.currentTimeMillis() & 0x7FFFFFFF)
            : (dedupKey.hashCode() & 0x7FFFFFFF);
        PendingIntent pi = PendingIntent.getActivity(
            ctx,
            notifId,
            openIntent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new Notification.Builder(ctx, CHANNEL_HIGH);
        } else {
            b = new Notification.Builder(ctx)
                .setPriority(Notification.PRIORITY_HIGH)
                .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION))
                .setVibrate(new long[] { 0, 220, 120, 260 });
        }

        String safeTitle = (title == null || title.trim().isEmpty()) ? "Ditya Hub" : title.trim();
        String safeBody = body == null ? "" : body.trim();

        b.setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(safeTitle)
            .setContentText(safeBody)
            .setStyle(new Notification.BigTextStyle().bigText(safeBody))
            .setAutoCancel(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(pi);

        nm.notify(notifId, b.build());
    }
}
