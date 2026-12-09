package com.somnexahealth.app;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintManager;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Map;
import java.util.HashMap;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ROOT = "https://" + HOST + "/";
    private static final String LIVE = "https://somna-sleep-health.rationalflame3.chatgpt.site/";
    private static final String CHANNEL = "somnexa-reminders";
    private static final int NOTIFICATION_REQUEST = 101;
    private static final int EXPORT_REQUEST = 102;
    private WebView web;
    private byte[] pendingExport;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(16, 27, 55));
        web = new WebView(this);
        frame.addView(web, new FrameLayout.LayoutParams(-1, -1));
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            }
            return insets;
        });
        setContentView(frame);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setSupportMultipleWindows(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new DeviceActions(), "SomnexaAndroid");

        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loadLocal(request);
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (local(url)) return false;
                if (request.isForMainFrame() && ("https".equals(url.getScheme()) || "mailto".equals(url.getScheme()))) {
                    openExternal(url);
                }
                return true;
            }
        });
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                return loadLocal(request);
            }
        });
        createNotificationChannel();
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(ROOT);
    }

    private boolean local(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost())
                && (url.getPort() == -1 || url.getPort() == 443);
    }

    private WebResourceResponse loadLocal(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!local(uri)) return null;
        String path = uri.getPath();
        if (path == null || path.equals("/")) path = "/index.html";
        if (!path.matches("/[a-zA-Z0-9][a-zA-Z0-9._-]*") || path.contains("..")) return notFound();
        String mime = "text/plain";
        if (path.endsWith(".html")) mime = "text/html";
        else if (path.endsWith(".js")) mime = "text/javascript";
        else if (path.endsWith(".css")) mime = "text/css";
        else if (path.endsWith(".svg")) mime = "image/svg+xml";
        else if (path.endsWith(".webmanifest")) mime = "application/manifest+json";
        try {
            return new WebResourceResponse(mime, "UTF-8", 200, "OK", responseHeaders(
                    "Content-Security-Policy",
                    "default-src 'self'; connect-src 'self' blob: https://ctqvxmvlwjllbwjldcrc.supabase.co wss://ctqvxmvlwjllbwjldcrc.supabase.co; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'none'; object-src 'none'; base-uri 'none'",
                    "Cache-Control", "no-store"
            ), getAssets().open(path.substring(1)));
        } catch (IOException unavailable) {
            return notFound();
        }
    }

    private Map<String, String> responseHeaders(String first, String firstValue, String second, String secondValue) {
        Map<String, String> headers = new HashMap<>();
        headers.put(first, firstValue);
        headers.put(second, secondValue);
        return headers;
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private void openExternal(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
        catch (ActivityNotFoundException unavailable) {
            Toast.makeText(this, "No app can open this link.", Toast.LENGTH_SHORT).show();
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Somnexa reminders", NotificationManager.IMPORTANCE_DEFAULT));
        }
    }

    private String notificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return "default";
        return getSystemService(NotificationManager.class).areNotificationsEnabled() ? "granted" : "denied";
    }

    private final class DeviceActions {
        @JavascriptInterface public void openCalendar() {
            runOnUiThread(() -> openExternal(Uri.parse(LIVE + "#reminders")));
        }

        @JavascriptInterface public String notificationStatus() { return notificationPermission(); }

        @JavascriptInterface public void enableNotifications() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && !notificationPermission().equals("granted")) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_REQUEST);
                } else updateNotificationStatus();
            });
        }

        @JavascriptInterface public boolean notify(String label, String identifier) {
            if (!notificationPermission().equals("granted") || label == null || label.length() > 80 || identifier == null || identifier.length() > 40) return false;
            Intent intent = new Intent(MainActivity.this, MainActivity.class);
            PendingIntent open = PendingIntent.getActivity(MainActivity.this, 0, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(MainActivity.this, CHANNEL) : new Notification.Builder(MainActivity.this);
            builder.setSmallIcon(R.drawable.somnexa_icon).setContentTitle("Somnexa · " + label)
                    .setContentText("Your sleep reminder is ready.").setContentIntent(open).setAutoCancel(true);
            try { getSystemService(NotificationManager.class).notify(identifier.hashCode(), builder.build()); return true; }
            catch (SecurityException blocked) { return false; }
        }

        @JavascriptInterface public void printReport() {
            runOnUiThread(() -> getSystemService(PrintManager.class).print("Somnexa Sleep Report",
                    web.createPrintDocumentAdapter("Somnexa Sleep Report"), null));
        }

        @JavascriptInterface public void saveExport(String filename, String kind, String encoded) {
            if (filename == null || !filename.matches("[a-zA-Z0-9._-]{1,100}") || encoded == null
                    || encoded.length() > 14_000_000 || kind == null) return;
            String mime;
            if (kind.equals("csv")) mime = "text/csv";
            else if (kind.equals("ics")) mime = "text/calendar";
            else if (kind.equals("xlsx")) mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            else if (kind.equals("json")) mime = "application/json";
            else return;
            final byte[] bytes;
            try { bytes = Base64.decode(encoded, Base64.DEFAULT); }
            catch (IllegalArgumentException malformed) { return; }
            runOnUiThread(() -> {
                if (pendingExport != null) return;
                pendingExport = bytes;
                Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(mime).putExtra(Intent.EXTRA_TITLE, filename);
                try { startActivityForResult(create, EXPORT_REQUEST); }
                catch (ActivityNotFoundException unavailable) {
                    pendingExport = null;
                    Toast.makeText(MainActivity.this, "No file picker is available.", Toast.LENGTH_SHORT).show();
                }
            });
        }
    }

    private void updateNotificationStatus() {
        web.evaluateJavascript("window.dispatchEvent(new Event('somnexaAndroidNotificationChanged'))", null);
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == NOTIFICATION_REQUEST) updateNotificationStatus();
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != EXPORT_REQUEST) return;
        byte[] bytes = pendingExport;
        pendingExport = null;
        Uri location = data == null ? null : data.getData();
        if (result != RESULT_OK || bytes == null || location == null) return;
        try (OutputStream file = getContentResolver().openOutputStream(location)) {
            if (file == null) throw new IOException("No destination stream");
            file.write(bytes);
            Toast.makeText(this, "Export saved.", Toast.LENGTH_SHORT).show();
        } catch (IOException failed) {
            Toast.makeText(this, "Could not save the export.", Toast.LENGTH_SHORT).show();
        }
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("SomnexaAndroid");
            web.destroy();
        }
        super.onDestroy();
    }
}
