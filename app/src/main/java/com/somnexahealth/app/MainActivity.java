package com.somnexahealth.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

public final class MainActivity extends Activity {
    private static final Uri SOMNEXA = Uri.parse("https://somna-sleep-health.rationalflame3.chatgpt.site/");

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent browser = new Intent(Intent.ACTION_VIEW, SOMNEXA);
        browser.addCategory(Intent.CATEGORY_BROWSABLE);
        // A browser that supports Custom Tabs uses its normal profile with an app-themed toolbar.
        Bundle customTab = new Bundle();
        customTab.putBinder("android.support.customtabs.extra.SESSION", null);
        customTab.putInt("android.support.customtabs.extra.TOOLBAR_COLOR", 0xff101b37);
        customTab.putBoolean("android.support.customtabs.extra.ENABLE_URLBAR_HIDING", true);
        browser.putExtras(customTab);
        try {
            startActivity(browser);
            finish();
        } catch (ActivityNotFoundException unavailable) {
            new AlertDialog.Builder(this)
                    .setTitle("Open Somnexa")
                    .setMessage("Install or enable a web browser to open Somnexa.")
                    .setPositiveButton("Close", (dialog, button) -> finish())
                    .setOnCancelListener(dialog -> finish())
                    .show();
        }
    }
}
