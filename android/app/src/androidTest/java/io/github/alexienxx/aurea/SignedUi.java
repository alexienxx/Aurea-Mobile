package io.github.alexienxx.aurea;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.UiAutomation;
import android.graphics.Rect;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityNodeInfo;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** External, continuous accessibility session. Runs from the lab APK, never in the release. */
final class SignedUi {
    private static final String APP = "io.github.alexienxx.aurea";
    private final UiAutomation ui;
    String stage = "setup";

    SignedUi(UiAutomation ui) {
        this.ui = ui;
        AccessibilityServiceInfo info = ui.getServiceInfo();
        info.flags |= AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS;
        ui.setServiceInfo(info);
    }

    private void index(AccessibilityNodeInfo node, Map<String,AccessibilityNodeInfo> result) {
        if (node == null || !APP.contentEquals(node.getPackageName())) return;
        String id = node.getViewIdResourceName();
        if (id != null) result.put(id, node);
        for (int i=0; i<node.getChildCount(); i++) index(node.getChild(i), result);
    }

    private Map<String,AccessibilityNodeInfo> screen(String id) {
        stage = "find " + id;
        for (int i=0; i<30; i++) {
            Map<String,AccessibilityNodeInfo> result = new HashMap<>();
            index(ui.getRootInActiveWindow(), result);
            if (result.containsKey(id)) return result;
            SystemClock.sleep(175);
        }
        throw new AssertionError(stage);
    }

    private void command(String cmd) throws IOException {
        try (var stream = new ParcelFileDescriptor.AutoCloseInputStream(ui.executeShellCommand(cmd))) {
            byte[] slab = new byte[512];
            while (stream.read(slab) != -1) { /* discard output */ }
        }
        SystemClock.sleep(500);
    }

    private void tap(String id) throws IOException {
        for (int i=0; i<7; i++) {
            Rect bounds = new Rect();
            AccessibilityNodeInfo button = screen(id).get(id);
            button.getBoundsInScreen(bounds);
            stage = "tap " + id;
            if (button.isVisibleToUser() && bounds.height() >= 16 && bounds.width() > 0) {
                command("input tap " + bounds.centerX() + " " + bounds.centerY());
                return;
            }
            Rect win = new Rect();
            ui.getRootInActiveWindow().getBoundsInScreen(win);
            command("input swipe " + win.centerX() + " " + win.height()*3/4 + " "
                    + win.centerX() + " " + win.height()*2/5 + " 460");
        }
        throw new AssertionError(stage);
    }

    private String text(String id) {
        CharSequence value = screen(id).get(id).getText();
        return value == null ? "" : value.toString();
    }

    private String awaitText(String id, String expected, String differentFrom) {
        for (int attempt=0; attempt<24; attempt++) {
            AccessibilityNodeInfo node = screen(id).get(id);
            if (node.refresh() && node.getText() != null) {
                String value = node.getText().toString();
                if (value.contains(expected) && !value.equals(differentFrom)) return value;
            }
            SystemClock.sleep(175);
        }
        stage = "wait for " + id;
        throw new AssertionError(stage);
    }

    private void require(boolean passed, String label) {
        stage = label;
        if (!passed) throw new AssertionError(label);
    }

    void run(boolean freshOnly) throws IOException {
        Map<String,AccessibilityNodeInfo> first = screen("introHelp");
        String picker = text("scenario-pick");
        // WebView 91 exposes the accessible label itself as the empty spinner value.
        require((picker.isEmpty() || picker.equals(text("scenario-caption"))) &&
                !first.containsKey("kw") && !first.containsKey("generate"), "blank selector");
        if (freshOnly) return;
        tap("aboutButton");
        require(text("credit").equals("Created by Alexièn · Developed with Codex") &&
                text("edition").equals("0.1.3"), "credit and version");
        tap("aboutButton");
        // A WebView layout can finish after the accessibility tree changes.
        for (int i=0; i<20 && screen("aboutButton").containsKey("credit"); i++) {
            SystemClock.sleep(120);
        }
        require(text("aboutButton").equals("About"), "information closed");
        SystemClock.sleep(450);
        tap("scenario-pick");
        screen("chooser");
        command("input keyevent 20 66");
        tap("example");
        tap("generate");
        String original = awaitText("out", "price quote", null);
        require(original.contains("price quote") && original.startsWith("Respond in US English."), "generated");
        tap("regen");
        String variant = awaitText("out", "price quote", original);
        require(!original.equals(variant) && variant.contains("price quote"), "regenerated");
        tap("copy");
        awaitText("status", "Copied", null);
        command("input keyevent 3");
        SystemClock.sleep(600);
        AccessibilityNodeInfo root = ui.getRootInActiveWindow();
        require(root != null && !APP.contentEquals(root.getPackageName()), "Home");
        command("am start -W -n " + APP + "/.MainActivity");
        require(text("out").equals(variant), "resumed");
    }
}