package com.somnexahealth.app;

import android.app.Activity;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.WindowManager;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.concurrent.*;

public class MainActivity extends Activity {
    private static final String BACKEND = "https://ctqvxmvlwjllbwjldcrc.supabase.co";
    private static final String PUBLIC_KEY = "sb_publishable_Qva1ibAoKRsatjH_ngmqTQ_Kcd4BkqW";
    private static final String SITE = "https://somnexahealth.netlify.app/";
    private static final int INK = Color.rgb(24, 39, 58);
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private LinearLayout content;
    private TextView status;
    private String token, refreshToken, userId, name;
    private JSONObject journal;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        login();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void screen(String heading, String subtitle) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Color.rgb(241, 246, 252));
        content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(24), dp(56), dp(24), dp(36));
        scroll.addView(content);
        setContentView(scroll);
        scroll.setOnApplyWindowInsetsListener((view, insets) -> {
            content.setPadding(dp(24), Math.max(dp(40), insets.getSystemWindowInsetTop() + dp(20)),
                    dp(24), insets.getSystemWindowInsetBottom() + dp(24));
            return insets;
        });
        label("SOMNEXA", 15);
        label(heading, 32);
        label(subtitle, 16);
        status = label("", 14);
    }

    private TextView label(String text, int size) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(INK);
        view.setPadding(0, dp(6), 0, dp(6));
        content.addView(view);
        return view;
    }

    private Button button(String text, Runnable action) {
        Button view = new Button(this);
        view.setAllCaps(false);
        view.setText(text);
        view.setOnClickListener(v -> action.run());
        content.addView(view);
        return view;
    }

    private EditText field(String label, int type) {
        EditText view = new EditText(this);
        view.setSingleLine(true);
        view.setTextColor(INK);
        view.setHintTextColor(INK);
        view.setHint(label);
        view.setInputType(type);
        content.addView(view);
        return view;
    }

    private void login() {
        screen("Sign in", "Your sleep diary and recent nights.");
        EditText email = field("Email address", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText password = field("Password", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        Button signIn = button("Sign in", () -> {});
        signIn.setOnClickListener(v -> {
            String address = email.getText().toString().trim();
            String secret = password.getText().toString();
            if (address.isEmpty() || secret.isEmpty()) {
                status.setText("Enter your email address and password.");
                return;
            }
            password.setText("");
            run(() -> {
                JSONObject auth = new JSONObject(request("POST", "/auth/v1/token?grant_type=password",
                        new JSONObject().put("email", address).put("password", secret), false));
                token = auth.getString("access_token");
                refreshToken = auth.getString("refresh_token");
                JSONObject user = auth.getJSONObject("user");
                userId = UUID.fromString(user.getString("id")).toString();
                JSONObject profile = new JSONArray(request("GET", "/rest/v1/somnexa_profiles?select=display_name&user_id=eq." + userId, null, true)).getJSONObject(0);
                name = profile.optString("display_name");
                reload();
            }, this::dashboard);
        });
        button("Create an account or reset password on Somnexa", () ->
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(SITE))));
    }

    private void dashboard() {
        screen("Sleep diary", name.isEmpty() ? "Your saved sleep records" : "Welcome, " + name);
        button("Log a night", this::editor);
        Button reload = button("Refresh records", () -> {});
        reload.setOnClickListener(v -> run(this::reload, this::dashboard));
        button("Sign out", () -> {
            token = refreshToken = userId = name = null;
            journal = null;
            login();
        });
        JSONArray records = journal.optJSONObject("diary") == null ? null : journal.optJSONObject("diary").optJSONArray("records");
        List<JSONObject> sorted = new ArrayList<>();
        for (int i = 0; records != null && i < records.length(); i++) {
            JSONObject record = records.optJSONObject(i);
            if (record != null) sorted.add(record);
        }
        sorted.sort((a, b) -> b.optString("date").compareTo(a.optString("date")));
        if (sorted.isEmpty()) label("No nights logged yet.", 16);
        for (JSONObject record : sorted) {
            String bed = record.optString("bed");
            String wake = record.optString("wake");
            int period = span(bed, wake);
            int minutes = Math.max(0, period - record.optInt("awake") - record.optInt("latency"));
            String summary = period < 0 ? "Duration unavailable" : minutes / 60 + " h " + minutes % 60 + " min";
            label(record.optString("date") + "     " + summary + "\n" + bed + " – " + wake, 16);
        }
    }

    private void editor() {
        screen("Log a night", "Pick the date you woke up and enter your sleep times.");
        Calendar now = Calendar.getInstance();
        String[] values = {new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now.getTime()), null, null};
        Button date = button(values[0], () -> {});
        date.setOnClickListener(v -> new DatePickerDialog(this, (picker, year, month, day) -> {
            values[0] = String.format(Locale.US, "%04d-%02d-%02d", year, month + 1, day);
            date.setText(values[0]);
        }, now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH)).show());
        time(values, 1, "Bedtime", 22);
        time(values, 2, "Wake time", 7);
        EditText awake = field("Minutes awake overnight (optional)", InputType.TYPE_CLASS_NUMBER);
        EditText notes = field("Notes (optional)", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        Button save = button("Save to sleep diary", () -> {});
        save.setOnClickListener(v -> {
            int duration = span(values[1], values[2]);
            int interrupted;
            try {
                String input = awake.getText().toString();
                interrupted = input.isEmpty() ? 0 : Integer.parseInt(input);
            } catch (NumberFormatException e) {
                interrupted = -1;
            }
            if (duration <= 0 || interrupted < 0 || interrupted >= duration) {
                status.setText("Choose two different times and check your minutes awake.");
                return;
            }
            final int awakeMinutes = interrupted;
            String note = notes.getText().toString().trim();
            if (note.length() > 1000) {
                status.setText("Use 1,000 characters or fewer for notes.");
                return;
            }
            String[] entry = values.clone();
            run(() -> addRecord(entry, awakeMinutes, note), this::dashboard);
        });
        button("Back to diary", this::dashboard);
    }

    private void time(String[] values, int index, String label, int initialHour) {
        Button button = button(label, () -> {});
        button.setOnClickListener(v -> new TimePickerDialog(this, (picker, hour, minute) -> {
            values[index] = String.format(Locale.US, "%02d:%02d", hour, minute);
            button.setText(label + " · " + values[index]);
        }, initialHour, 0, true).show());
    }

    private int span(String bed, String wake) {
        if (bed == null || wake == null || !bed.matches("[0-2][0-9]:[0-5][0-9]") || !wake.matches("[0-2][0-9]:[0-5][0-9]")) return -1;
        int start = Integer.parseInt(bed.substring(0, 2)) * 60 + Integer.parseInt(bed.substring(3));
        int end = Integer.parseInt(wake.substring(0, 2)) * 60 + Integer.parseInt(wake.substring(3));
        return (1440 + end - start) % 1440;
    }

    private String journalPath() {
        return "/rest/v1/somnexa_journals?user_id=eq." + userId + "&select=diary,updated_at";
    }

    private void reload() throws Exception {
        journal = new JSONArray(request("GET", journalPath(), null, true)).getJSONObject(0);
    }

    private void addRecord(String[] entry, int awake, String notes) throws Exception {
        reload();
        JSONObject diary = journal.optJSONObject("diary");
        if (diary == null) diary = new JSONObject();
        JSONArray records = diary.optJSONArray("records");
        if (records == null) records = new JSONArray();
        for (int i = 0; i < records.length(); i++) {
            JSONObject existing = records.optJSONObject(i);
            if (existing != null && entry[0].equals(existing.optString("date"))) {
                throw new DisplayError("This date already has an entry. Choose another date or edit it on Somnexa.");
            }
        }
        records.put(new JSONObject().put("date", entry[0]).put("bed", entry[1]).put("wake", entry[2])
                .put("awake", awake).put("quality", "").put("notes", notes));
        diary.put("records", records);
        String version = URLEncoder.encode(journal.getString("updated_at"), "UTF-8");
        JSONArray saved = new JSONArray(request("PATCH", journalPath() + "&updated_at=eq." + version,
                new JSONObject().put("diary", diary), true));
        if (saved.length() != 1) throw new DisplayError("Your diary changed elsewhere. Tap Save again to retry.");
        journal = saved.getJSONObject(0);
    }

    private String request(String method, String path, JSONObject body, boolean authenticated) throws Exception {
        try {
            return exchange(method, path, body, authenticated ? token : null);
        } catch (HttpFailure error) {
            if (!authenticated || error.status != 401) throw error;
            JSONObject renewed = new JSONObject(exchange("POST", "/auth/v1/token?grant_type=refresh_token",
                    new JSONObject().put("refresh_token", refreshToken), null));
            token = renewed.getString("access_token");
            refreshToken = renewed.getString("refresh_token");
            return exchange(method, path, body, token);
        }
    }

    private String exchange(String method, String path, JSONObject body, String credential) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(BACKEND + path).openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(12000);
            connection.setRequestMethod(method);
            connection.setRequestProperty("apikey", PUBLIC_KEY);
            if (credential != null) connection.setRequestProperty("Authorization", "Bearer " + credential);
            if (body != null) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json");
                if ("PATCH".equals(method)) connection.setRequestProperty("Prefer", "return=representation");
                try (OutputStream out = connection.getOutputStream()) {
                    out.write(body.toString().getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = connection.getResponseCode();
            if (code < 200 || code >= 300) throw new HttpFailure(code);
            try (InputStream in = connection.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[4096];
                int count;
                while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
                return out.toString("UTF-8");
            }
        } finally {
            connection.disconnect();
        }
    }

    private interface Operation { void perform() throws Exception; }
    private static class DisplayError extends Exception { DisplayError(String text) { super(text); } }
    private static class HttpFailure extends Exception {
        final int status;
        HttpFailure(int status) { this.status = status; }
    }

    private void run(Operation action, Runnable success) {
        TextView message = status;
        LinearLayout current = content;
        for (int i = 0; i < current.getChildCount(); i++) current.getChildAt(i).setEnabled(false);
        message.setText("Connecting…");
        worker.execute(() -> {
            String failure = null;
            try {
                action.perform();
            } catch (DisplayError error) {
                failure = error.getMessage();
            } catch (HttpFailure error) {
                failure = error.status == 400 || error.status == 401
                        ? "Check your sign-in details and confirm your email if needed."
                        : "Somnexa could not complete the request. Please try again.";
            } catch (Exception error) {
                failure = "Could not load or save your diary. Check your connection and try again.";
            }
            String result = failure;
            runOnUiThread(() -> {
                if (isDestroyed() || content != current) return;
                for (int i = 0; i < current.getChildCount(); i++) current.getChildAt(i).setEnabled(true);
                if (result == null) success.run();
                else message.setText(result);
            });
        });
    }

    @Override protected void onDestroy() {
        worker.shutdownNow();
        super.onDestroy();
    }
}
