package com.orakeltradingacademy.journal;

import android.net.Uri;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

/**
 * Tells the site that it runs in the app from Google Play, where nothing may be sold outside
 * Google's own billing: see src/lib/playApp.ts. Links that open the app say so too.
 */
public class PlayLauncherActivity extends LauncherActivity {
    @Override
    protected Uri getLaunchingUrl() {
        return super.getLaunchingUrl().buildUpon().appendQueryParameter("app", "play").build();
    }
}
