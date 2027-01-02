package com.larzzcode.dityahub;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONObject;

public final class PrayerAndShiftAlarmEngine {
    // Pilangsari, Majalengka (Kemenag RI parameters matching prayerTimesEngine.ts)
    private static final double LAT = -6.6150747;
    private static final double LON = 108.2124651;
    private static final double TZ_HOURS = 7.0;

    private static final String[] PRAYER_KEYS = { "subuh", "dzuhur", "ashar", "maghrib", "isya" };
    private static final String[] PRAYER_LABELS = { "Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya" };

    private PrayerAndShiftAlarmEngine() {}

    private static double sinD(double deg) {
        return Math.sin(Math.toRadians(deg));
    }

    private static double cosD(double deg) {
        return Math.cos(Math.toRadians(deg));
    }

    private static double tanD(double deg) {
        return Math.tan(Math.toRadians(deg));
    }

    private static double asinD(double val) {
        return Math.toDegrees(Math.asin(Math.max(-1.0, Math.min(1.0, val))));
    }

    private static double acosD(double val) {
        return Math.toDegrees(Math.acos(Math.max(-1.0, Math.min(1.0, val))));
    }

    private static double atanD(double val) {
        return Math.toDegrees(Math.atan(val));
    }

    private static double atan2D(double y, double x) {
        return Math.toDegrees(Math.atan2(y, x));
    }

    private static double fixAngle(double angle) {
        double res = angle % 360.0;
        return res < 0 ? res + 360.0 : res;
    }

    private static double fixHour(double hour) {
        double res = hour % 24.0;
        return res < 0 ? res + 24.0 : res;
    }

    private static double toJulianDayUtc(int year, int month, int day, double hourUtc) {
        int y = year;
        int m = month;
        if (m <= 2) {
            y -= 1;
            m += 12;
        }
        int a = y / 100;
        int b = 2 - a + (a / 4);
        return Math.floor(365.25 * (y + 4716))
            + Math.floor(30.6001 * (m + 1))
            + day
            + hourUtc / 24.0
            + b
            - 1524.5;
    }

    private static double hourAngleForAltitude(double altDeg, double latDeg, double declDeg) {
        double denom = cosD(latDeg) * cosD(declDeg);
        if (Math.abs(denom) < 1e-8) return 0.0;
        double cosH = (sinD(altDeg) - sinD(latDeg) * sinD(declDeg)) / denom;
        return acosD(Math.max(-1.0, Math.min(1.0, cosH))) / 15.0;
    }

    private static String fmtClock(int minuteOfDay) {
        int safe = ((minuteOfDay % 1440) + 1440) % 1440;
        return String.format(Locale.US, "%02d:%02d", safe / 60, safe % 60);
    }

    public static int[] computeMajalengkaMinutes(int year, int month, int day) {
        double jd = toJulianDayUtc(year, month, day, 12.0 - TZ_HOURS);
        double d = jd - 2451545.0;

        double g = fixAngle(357.529 + 0.98560028 * d);
        double q = fixAngle(280.459 + 0.98564736 * d);
        double lSun = fixAngle(q + 1.915 * sinD(g) + 0.02 * sinD(2.0 * g));
        double obliquity = 23.439 - 0.00000036 * d;

        double raHours = atan2D(cosD(obliquity) * sinD(lSun), cosD(lSun)) / 15.0;
        double eqt = q / 15.0 - fixHour(raHours);
        if (eqt > 12.0) eqt -= 24.0;
        if (eqt < -12.0) eqt += 24.0;

        double decl = asinD(sinD(obliquity) * sinD(lSun));
        double noon = 12.0 + TZ_HOURS - LON / 15.0 - eqt;

        int subuh = (int) Math.round((noon - hourAngleForAltitude(-20.0, LAT, decl)) * 60.0) + 2;
        int dzuhur = (int) Math.round(noon * 60.0) + 2;
        double asrAlt = atanD(1.0 / (1.0 + tanD(Math.abs(LAT - decl))));
        int ashar = (int) Math.round((noon + hourAngleForAltitude(asrAlt, LAT, decl)) * 60.0) + 2;
        int maghrib = (int) Math.round((noon + hourAngleForAltitude(-0.833, LAT, decl)) * 60.0) + 2;
        int isya = (int) Math.round((noon + hourAngleForAltitude(-18.0, LAT, decl)) * 60.0) + 2;

        return new int[] { subuh, dzuhur, ashar, maghrib, isya };
    }

    private static boolean inWindow(int nowMin, int targetMin, int maxLate) {
        int diff = nowMin - targetMin;
        return diff >= 0 && diff <= maxLate;
    }

    public static void tick(Context ctx) {
        SharedPreferences sp = NotifHelper.prefs(ctx);
        if (!sp.getBoolean(NotifHelper.KEY_REMINDERS_ENABLED, true)) return;

        Calendar cal = Calendar.getInstance(TimeZone.getTimeZone("GMT+7"));
        int year = cal.get(Calendar.YEAR);
        int month = cal.get(Calendar.MONTH) + 1;
        int day = cal.get(Calendar.DAY_OF_MONTH);
        int hour = cal.get(Calendar.HOUR_OF_DAY);
        int minute = cal.get(Calendar.MINUTE);
        int nowMin = hour * 60 + minute;
        String isoDate = String.format(Locale.US, "%04d-%02d-%02d", year, month, day);

        // 1. Offline Kemenag RI Majalengka Imsak, 10m Pre-Adzan, and Adzan reminders
        int[] prayerMins = computeMajalengkaMinutes(year, month, day);
        int imsakMin = prayerMins[0] - 10;
        if (inWindow(nowMin, imsakMin, 2)) {
            NotifHelper.showAlert(
                ctx,
                "Waktu Imsak (" + fmtClock(imsakMin) + " WIB)",
                "Pengingat Imsak untuk wilayah Pilangsari, Majalengka.",
                isoDate + ":prayer:imsak:now",
                "/#home"
            );
        }

        for (int i = 0; i < prayerMins.length; i++) {
            int pMin = prayerMins[i];
            String pKey = PRAYER_KEYS[i];
            String pLabel = PRAYER_LABELS[i];
            if (inWindow(nowMin, pMin - 10, 2)) {
                int left = Math.max(0, pMin - nowMin);
                NotifHelper.showAlert(
                    ctx,
                    left + " Menit Menuju " + pLabel,
                    "Waktu " + pLabel + " di Pilangsari, Majalengka pukul " + fmtClock(pMin) + " WIB.",
                    isoDate + ":prayer:" + pKey + ":pre10",
                    "/#home"
                );
            } else if (inWindow(nowMin, pMin, 2)) {
                NotifHelper.showAlert(
                    ctx,
                    "Waktu Sholat " + pLabel + " Tiba",
                    "Pukul " + fmtClock(pMin) + " WIB untuk wilayah Pilangsari, Majalengka.",
                    isoDate + ":prayer:" + pKey + ":now",
                    "/#home"
                );
            }
        }

        // 2. Synced shift depart / start / return reminders
        String shift = sp.getString(NotifHelper.KEY_TODAY_SHIFT, "");
        if ("1".equals(shift)) {
            checkShiftAlarms(ctx, isoDate, nowMin, "Shift 1 Pagi", 300, 360, 840);
        } else if ("2".equals(shift)) {
            checkShiftAlarms(ctx, isoDate, nowMin, "Shift 2 Siang", 780, 840, 1320);
        } else if ("3".equals(shift)) {
            checkShiftAlarms(ctx, isoDate, nowMin, "Shift 3 Malam", 1260, 1320, 360);
        } else if ("NON".equals(shift)) {
            checkShiftAlarms(ctx, isoDate, nowMin, "Non Shift", 420, 480, 960);
        } else if ("5JK".equals(shift)) {
            checkShiftAlarms(ctx, isoDate, nowMin, "Shift 5 Jam", 420, 480, 780);
        } else if ("MID".equals(shift)) {
            checkShiftAlarms(ctx, isoDate, nowMin, "Middle Shift", 540, 600, 1080);
        }

        // 3. Offline Wirid reminders (Al-Waqi'ah 05:30 WIB, Al-Mulk/Al-Baqarah 20:30 WIB)
        JSONObject quran;
        try {
            quran = new JSONObject(sp.getString(NotifHelper.KEY_QURAN_JSON, "{}"));
        } catch (Exception e) {
            quran = new JSONObject();
        }
        if (inWindow(nowMin, 330, 3) && !quran.optBoolean("waqiah", false)) {
            NotifHelper.showAlert(
                ctx,
                "Wirid Pagi: Al-Waqi'ah",
                "Sempatkan membaca Surat Al-Waqi'ah sebelum beraktivitas.",
                isoDate + ":quran:waqiah",
                "/#quran"
            );
        }
        boolean nightPending = !quran.optBoolean("mulk", false) || !quran.optBoolean("baqarah_last3", false);
        if (inWindow(nowMin, 1230, 3) && nightPending) {
            NotifHelper.showAlert(
                ctx,
                "Wirid Malam: Al-Mulk & Al-Baqarah",
                "Waktunya menyelesaikan wirid malam sebelum beristirahat.",
                isoDate + ":quran:night",
                "/#quran"
            );
        }
    }

    private static void checkShiftAlarms(
        Context ctx,
        String isoDate,
        int nowMin,
        String shiftLabel,
        int departMin,
        int startMin,
        int endMin
    ) {
        if (inWindow(nowMin, departMin - 60, 2)) {
            NotifHelper.showAlert(
                ctx,
                "Persiapan " + shiftLabel,
                "1 jam menuju waktu berangkat kerja (" + fmtClock(departMin) + " WIB).",
                isoDate + ":shift:prep60",
                "/#schedule"
            );
        }
        if (inWindow(nowMin, departMin - 15, 2)) {
            NotifHelper.showAlert(
                ctx,
                "15 Menit Lagi Berangkat (" + shiftLabel + ")",
                "Periksa perlengkapan dan kondisi cuaca rute Pilangsari.",
                isoDate + ":shift:depart15",
                "/#schedule"
            );
        }
        if (inWindow(nowMin, startMin, 2)) {
            NotifHelper.showAlert(
                ctx,
                "Mulai " + shiftLabel,
                "Jam kerja dimulai pukul " + fmtClock(startMin) + " WIB.",
                isoDate + ":shift:start",
                "/#schedule"
            );
        }
        if (inWindow(nowMin, endMin - 15, 2)) {
            NotifHelper.showAlert(
                ctx,
                "Persiapan Pulang (" + shiftLabel + ")",
                "15 menit lagi jam selesai kerja (" + fmtClock(endMin) + " WIB).",
                isoDate + ":shift:return15",
                "/#schedule"
            );
        }
    }
}
