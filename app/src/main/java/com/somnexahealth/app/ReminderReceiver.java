package com.somnexahealth.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public final class ReminderReceiver extends BroadcastReceiver {
    private static final String FIRE = "com.somnexahealth.app.REMINDER";
    private static final String CHANNEL = "sleep-reminders";
    private static final String[] LABELS = {"Wind down", "Phone away", "Bedtime", "Wake up", "Reminder test"};
    private static final String[] IDS = {"wind", "phone", "bed", "wake"};

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("sleep-reminders", Context.MODE_PRIVATE);
    }

    static boolean exact(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static PendingIntent pending(Context c, int id) {
        return PendingIntent.getBroadcast(c, id, new Intent(c, ReminderReceiver.class)
            .setAction(FIRE).putExtra("id", id), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void schedule(Context c, int id, long when) {
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        if (exact(c)) {
            try {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending(c, id));
                return;
            } catch (SecurityException ignored) { }
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending(c, id));
    }

    private static void scheduleDaily(Context c, int id) {
        String time = prefs(c).getString(IDS[id], "");
        if (time.isEmpty()) {
            c.getSystemService(AlarmManager.class).cancel(pending(c, id));
            return;
        }
        Calendar next = Calendar.getInstance(TimeZone.getTimeZone(prefs(c).getString("zone", "UTC")));
        long now = next.getTimeInMillis();
        next.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time.substring(0, 2)));
        next.set(Calendar.MINUTE, Integer.parseInt(time.substring(3, 5)));
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= now) next.add(Calendar.DAY_OF_YEAR, 1);
        schedule(c, id, next.getTimeInMillis());
    }

    static void restore(Context c) {
        for (int id = 0; id < IDS.length; id++) scheduleDaily(c, id);
    }

    static void update(Context c, JSONObject data) throws JSONException {
        JSONArray reminders = data.getJSONArray("reminders");
        String zone = data.getString("zone");
        if (reminders.length() > IDS.length || zone.length() > 100) throw new JSONException("Invalid reminders");
        SharedPreferences.Editor editor = prefs(c).edit().putString("zone", zone);
        for (String id : IDS) editor.remove(id);
        for (int i = 0; i < reminders.length(); i++) {
            JSONArray row = reminders.getJSONArray(i);
            String id = row.getString(0), time = row.getString(1);
            if (!java.util.Arrays.asList(IDS).contains(id) || !time.matches("([01][0-9]|2[0-3]):[0-5][0-9]"))
                throw new JSONException("Invalid reminder time");
            editor.putString(id, time);
        }
        editor.apply();
        restore(c);
    }

    static void clear(Context c) {
        prefs(c).edit().clear().apply();
        restore(c);
        c.getSystemService(AlarmManager.class).cancel(pending(c, 4));
        for (int id = 0; id < LABELS.length; id++) c.getSystemService(NotificationManager.class).cancel(500 + id);
    }

    static void test(Context c) { schedule(c, 4, System.currentTimeMillis() + 10000); }

    @Override public void onReceive(Context context, Intent intent) {
        if (!FIRE.equals(intent.getAction())) {
            restore(context);
            return;
        }
        int id = intent.getIntExtra("id", -1);
        if (id < 0 || id >= LABELS.length) return;
        if (id < IDS.length) {
            if (prefs(context).getString(IDS[id], "").isEmpty()) return;
            scheduleDaily(context, id);
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (!manager.areNotificationsEnabled()) return;
        Intent open = new Intent(context, MainActivity.class).putExtra("showReminders", true)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent content = PendingIntent.getActivity(context, 20, open,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder notification;
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Sleep reminders", NotificationManager.IMPORTANCE_HIGH));
            notification = new Notification.Builder(context, CHANNEL);
        } else {
            notification = new Notification.Builder(context).setDefaults(Notification.DEFAULT_ALL).setPriority(Notification.PRIORITY_HIGH);
        }
        manager.notify(500 + id, notification.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Somnexa · " + LABELS[id]).setContentText("Your sleep reminder is ready.")
            .setContentIntent(content).setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build());
    }
}
