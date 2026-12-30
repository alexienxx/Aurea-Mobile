package io.github.alexienxx.aurea;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.PersistableBundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://aurea.invalid/";
    private FrameLayout root;
    private WebView editor;
    private boolean foreground;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(252,247,245));
        root.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets pad = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(pad.left, pad.top, pad.right, pad.bottom);
                return WindowInsets.CONSUMED;
            });
            root.requestApplyInsets();
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        startEditor();
    }

    private void startEditor() {
        String page;
        try (InputStream source = getAssets().open("Aurea.html");
             ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
            byte[] chunk = new byte[8192];
            int n;
            while ((n = source.read(chunk)) != -1) buffer.write(chunk, 0, n);
            page = buffer.toString(StandardCharsets.UTF_8.name());
        } catch (java.io.IOException e) {
            showFailure("The offline prompt builder is unavailable.");
            return;
        }
        if (WebView.getCurrentWebViewPackage() == null) {
            showFailure("Update Android System WebView and reopen Aurea.");
            return;
        }
        WebView.setWebContentsDebuggingEnabled(false);
        editor = new WebView(this);
        editor.setSaveEnabled(false);
        editor.setSaveFromParentEnabled(false);
        WebSettings settings = editor.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setDomStorageEnabled(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setJavaScriptEnabled(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        CookieManager.getInstance().setAcceptCookie(false);
        editor.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                if (r.isForMainFrame() && "GET".equals(r.getMethod()) && ORIGIN.equals(r.getUrl().toString())) {
                    return new WebResourceResponse("text/html", "utf-8", 200, "OK",
                            java.util.Collections.singletonMap("Cache-Control", "no-store"),
                            new java.io.ByteArrayInputStream(page.getBytes(StandardCharsets.UTF_8)));
                }
                return new WebResourceResponse("text/plain","utf-8",403,"Blocked",
                        java.util.Collections.emptyMap(), new java.io.ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail details) {
                if (editor == view) {
                    dispose();
                    showFailure("The system closed the editor. Your temporary draft was lost.");
                }
                return true;
            }
        });
        editor.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsPrompt(WebView w, String url, String marker,
                    String text, JsPromptResult result) {
                if (!trusted(w,url) || !"aurea.copy".equals(marker) || text == null
                        || text.isEmpty() || text.length() > 64000) {
                    result.cancel();
                    return true;
                }
                try {
                    ClipData clip = ClipData.newPlainText("Aurea", text);
                    PersistableBundle meta = new PersistableBundle();
                    meta.putBoolean("android.content.extra.IS_SENSITIVE", true);
                    clip.getDescription().setExtras(meta);
                    getSystemService(ClipboardManager.class).setPrimaryClip(clip);
                    result.confirm("copied");
                } catch (RuntimeException denied) { result.cancel(); }
                return true;
            }
            @Override public boolean onJsConfirm(WebView w, String url, String msg, JsResult result) {
                if (!trusted(w,url)) {
                    result.cancel();
                    return true;
                }
                new AlertDialog.Builder(MainActivity.this).setTitle("Aurea").setMessage(msg)
                    .setPositiveButton("Continue", (d, b) -> result.confirm())
                    .setNegativeButton("Cancel", (d, b) -> result.cancel())
                    .setOnCancelListener(d -> result.cancel()).show();
                return true;
            }
        });
        root.addView(editor, new FrameLayout.LayoutParams(-1,-1));
        editor.loadUrl(ORIGIN);
    }

    private boolean trusted(WebView w, String url) {
        return foreground && !isFinishing() && w == editor && ORIGIN.equals(url)
                && ORIGIN.equals(w.getUrl());
    }

    private void showFailure(String message) {
        TextView error = new TextView(this);
        error.setText(getString(R.string.retry_editor, message));
        error.setPadding(48,120,48,48);
        error.setOnClickListener(v -> {root.removeView(v); startEditor();});
        root.addView(error);
    }

    private void back() {
        if (editor == null) { finish(); return; }
        editor.evaluateJavascript("window.aureaDismissPicker && window.aureaDismissPicker()",
                closed -> { if (!"true".equals(closed) && foreground) moveTaskToBack(true); });
    }

    // Android 13 and later register a predictive back callback in onCreate.
    @Override public boolean onKeyUp(int keyCode, android.view.KeyEvent event) {
        if (Build.VERSION.SDK_INT < 33 && keyCode == android.view.KeyEvent.KEYCODE_BACK
                && event.isTracking() && !event.isCanceled()) {
            back();
            return true;
        }
        return super.onKeyUp(keyCode, event);
    }

    @Override protected void onPause() {
        foreground = false;
        if (editor != null) editor.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        foreground = true;
        if (editor != null) editor.onResume();
    }

    private void dispose() {
        if (editor == null) return;
        root.removeView(editor);
        editor.destroy();
        editor = null;
    }
    @Override protected void onDestroy() { dispose(); super.onDestroy(); }
}