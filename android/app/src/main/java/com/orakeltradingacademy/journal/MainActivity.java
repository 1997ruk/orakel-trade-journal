package com.orakeltradingacademy.journal;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private static final long RETRY_AFTER_MS = 60_000;
    private static long lastRestart = -RETRY_AFTER_MS;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() == null) return; // no display engine on this phone: Capacitor says so
        // Android may stop the process that draws the page, mostly for lack of memory. By default
        // the whole app closes: open the screen again instead, unless that has just been tried.
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                long now = SystemClock.elapsedRealtime();
                if (now - lastRestart < RETRY_AFTER_MS) return false;
                lastRestart = now;
                recreate();
                return true;
            }
        });
    }
}
