package com.somnexahealth.app;

import android.app.Activity;
import android.Manifest;
import android.app.NotificationManager;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import org.json.JSONObject;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.widget.FrameLayout;

public final class MainActivity extends Activity {
    private static final String HOME = "https://somnexahealth.netlify.app/";
    private WebView web;
    private boolean allowed(Uri u) { return "https".equals(u.getScheme()) && "somnexahealth.netlify.app".equalsIgnoreCase(u.getHost()) && (u.getPort() == -1 || u.getPort() == 443); }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        if (android.os.Build.VERSION.SDK_INT >= 21) root.setOnApplyWindowInsetsListener((v, insets) -> { v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom()); return insets.consumeSystemWindowInsets(); });
        setContentView(root);
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setJavaScriptCanOpenWindowsAutomatically(false);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "SomnexaAndroid", Collections.singleton(HOME.substring(0, HOME.length()-1)),
                (view, message, origin, isMainFrame, reply) -> {
                    if (!isMainFrame || !allowed(origin)) return;
                    try {
                        JSONObject data = new JSONObject(message.getData());
                        String command = data.getString("command");
                        String response = "";
                        switch (command) {
                            case "schedule": ReminderReceiver.update(this, data); break;
                            case "clear": ReminderReceiver.clear(this); break;
                            case "enable":
                                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 32);
                                else if (!notificationsAllowed())
                                    startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                                break;
                            case "exact":
                                if (Build.VERSION.SDK_INT >= 31 && !ReminderReceiver.exact(this))
                                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                                break;
                            case "test":
                                if (!notificationsAllowed()) response = "Enable Android notifications first.";
                                else {
                                    ReminderReceiver.test(this);
                                    response = ReminderReceiver.exact(this) ? "Test scheduled in 10 seconds. You can close the app." :
                                        "Test scheduled. Android may delay it until precise alarms are allowed.";
                                }
                                break;
                            case "status": break;
                            default: return;
                        }
                        reply.postMessage(new JSONObject().put("allowed", notificationsAllowed())
                            .put("exact", ReminderReceiver.exact(this)).put("message", response).toString());
                    } catch (Exception ignored) { }
                });
        }
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return handle(request.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) { return handle(Uri.parse(url)); }
            private boolean handle(Uri u) { if (allowed(u)) return false; if ("https".equals(u.getScheme()) || "mailto".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW,u)); } catch (Exception ignored) {} return true; }
        });
        web.setDownloadListener((url, agent, disposition, mime, size) -> new AlertDialog.Builder(this).setTitle("Download from Somnexa").setMessage("Open Somnexa in your browser to download files. You may need to sign in there.").setPositiveButton("Open browser",(dialog,which)->startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(HOME)))).setNegativeButton("Cancel",null).show());
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME + (getIntent().getBooleanExtra("showReminders", false) ? "#reminders" : ""));
    }
    private boolean notificationsAllowed() {
        return getSystemService(NotificationManager.class).areNotificationsEnabled();
    }
    @Override protected void onResume() {
        super.onResume();
        ReminderReceiver.restore(this);
        if (web != null) web.evaluateJavascript("window.somnexaNativeReminders?.status()", null);
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 32) web.evaluateJavascript("window.somnexaNativeReminders?.status()", null);
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra("showReminders", false))
            web.evaluateJavascript("if (typeof go === 'function') go('reminders');", null);
    }
    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); web.saveState(state); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
