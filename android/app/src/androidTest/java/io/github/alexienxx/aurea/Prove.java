package io.github.alexienxx.aurea;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;

/** Runs only against a disposable lab installation with an empty clipboard. */
public final class Prove extends Instrumentation {
    private Activity activity;
    private WebView web;
    private int checks;
    private String stage;
    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        if (!"synthetic-only".equals(args.getString("lab"))) {
            finish(Activity.RESULT_CANCELED, new Bundle());
            return;
        }
        signedMode = args.getString("signed");
        start();
    }
    private String signedMode;
    private void signedCheck() {
        Bundle out = new Bundle();
        SignedUi check = null;
        int result = Activity.RESULT_CANCELED;
        try {
            if (!"full".equals(signedMode) && !"fresh".equals(signedMode)) throw new IllegalArgumentException();
            if (!"io.github.alexienxx.aurea.lab".equals(getTargetContext().getPackageName())
                    || !android.os.Build.FINGERPRINT.contains("generic")
                    && !android.os.Build.MODEL.contains("sdk_gphone")) throw new IllegalStateException();
            check = new SignedUi(getUiAutomation());
            check.run("fresh".equals(signedMode));
            out.putString("stage", "OK " + signedMode);
            result = Activity.RESULT_OK;
        } catch (Throwable failure) {
            out.putString("stage", check == null ? "setup" : check.stage);
            out.putString("failure", failure.getClass().getSimpleName());
        }
        finish(result, out);
    }
    private WebView find(View v) {
        if (v instanceof WebView) return (WebView)v;
        if (v instanceof ViewGroup g) for(int i=0;i<g.getChildCount();i++){
            WebView child=find(g.getChildAt(i));
            if(child!=null)return child;
        }
        return null;
    }
    private String js(String expr) throws Exception {
        AtomicReference<String> result=new AtomicReference<>();
        CountDownLatch latch=new CountDownLatch(1);
        runOnMainSync(()->web.evaluateJavascript(expr, r->{result.set(r);latch.countDown();}));
        if(!latch.await(6,TimeUnit.SECONDS)) throw new AssertionError("script timeout");
        return result.get();
    }
    private void check(String name, String expression) throws Exception {
        stage=name;
        long end=SystemClock.elapsedRealtime()+5000;
        do {
            if("true".equals(js("Boolean("+expression+")"))){checks++;return;}
            SystemClock.sleep(120);
        }while(SystemClock.elapsedRealtime()<end);
        throw new AssertionError(name);
    }
    private void tap(String id) throws Exception {
        stage="locate "+id;
        js("document.getElementById('"+id+"').scrollIntoView({block:'center',behavior:'instant'})");
        SystemClock.sleep(350);
        JSONArray p=new JSONArray(js("(()=>{const e=document.getElementById('"+id+"'),b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2,innerWidth]})()"));
        int[] loc=new int[2];
        runOnMainSync(()->web.getLocationOnScreen(loc));
        double scale=web.getWidth()/p.getDouble(2);
        float x=loc[0]+(float)(p.getDouble(0)*scale),y=loc[1]+(float)(p.getDouble(1)*scale);
        stage="tap "+id;
        long at=SystemClock.uptimeMillis();
        for(int action:new int[]{MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP}){
            MotionEvent event=MotionEvent.obtain(at,SystemClock.uptimeMillis(),action,x,y,0);
            event.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN);
            sendPointerSync(event);
            event.recycle();
            SystemClock.sleep(70);
        }
        SystemClock.sleep(220);
    }
    @android.annotation.TargetApi(30)
    private boolean keyboardVisible(){
        AtomicReference<Boolean> visible=new AtomicReference<>(false);
        runOnMainSync(()->visible.set(web.getRootWindowInsets().isVisible(android.view.WindowInsets.Type.ime())));
        return visible.get();
    }
    private void accessiblePicker(String name) throws Exception {
        stage=name;
        android.app.UiAutomation access = getUiAutomation();
        for (int attempt=0;attempt<24;attempt++) {
            android.view.accessibility.AccessibilityNodeInfo node=access.getRootInActiveWindow();
            if (node!=null && getTargetContext().getPackageName().contentEquals(node.getPackageName())
                    && pickerNode(node)) {
                checks++;
                return;
            }
            SystemClock.sleep(220);
        }
        throw new AssertionError(name);
    }
    private boolean pickerNode(android.view.accessibility.AccessibilityNodeInfo node){
        if (node.isVisibleToUser() && node.isEnabled() && node.isClickable()
                && ("scenario-pick".equals(node.getViewIdResourceName())
                || "android.widget.Spinner".contentEquals(node.getClassName()))) return true;
        for(int i=0;i<node.getChildCount();i++){
            android.view.accessibility.AccessibilityNodeInfo child=node.getChild(i);
            if(child!=null && pickerNode(child))return true;
        }
        return false;
    }
    private void startApp(){
        Intent intent=getTargetContext().getPackageManager().getLaunchIntentForPackage(getTargetContext().getPackageName());
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        activity=startActivitySync(intent);
        runOnMainSync(()->web=find(activity.getWindow().getDecorView()));
    }
    @Override public void onStart(){
        if (signedMode != null) { signedCheck(); return; }
        Bundle out=new Bundle();
        int result=Activity.RESULT_CANCELED;
        try{
            stage="launch";
            startApp();
            check("ready","document.getElementById('studio') && !document.getElementById('studio').hidden");
            check("empty","!$('scenario').value && $('copy').disabled");
            accessiblePicker("accessible selector at launch");
            tap("scenario-pick");
            check("menu","!menu.hidden");
            sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK);
            check("back dismisses picker","menu.hidden && document.visibilityState==='visible'");
            accessiblePicker("accessible selector after back");
            tap("scenario-pick");
            check("picker reopens","!menu.hidden");
            tap("choice-1");
            check("scenario","office()");
            tap("kw");
            check("keyboard focus","document.activeElement===$('kw')");
            SystemClock.sleep(950);
            sendStringSync("quote");
            check("keyboard input","$('kw').value==='quote'");
            if (android.os.Build.VERSION.SDK_INT >= 30 && keyboardVisible()) {
                sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK);
                SystemClock.sleep(950);
                if(keyboardVisible())throw new AssertionError("keyboard still open");
                check("keyboard dismissed","document.visibilityState==='visible' && $('kw').value==='quote'");
            }
            tap("add");
            check("tag","$('kw').value==='' && tags.length===1 && tags[0]==='quote'");
            tap("example");
            check("example","tags.length===3");
            tap("generate");
            check("generate","$('out').value.includes('quote') && !$('copy').disabled");
            String first=js("$('out').value");
            tap("regen");
            check("regenerate","$('out').value!=="+first+" && $('out').value.includes('quote')");
            String second=js("$('out').value");
            tap("back");
            check("previous","$('out').value==="+first);
            tap("next");
            check("next","$('out').value==="+second);
            tap("copy");
            check("native copy","$('status').textContent.startsWith('Copied')");
            stage="clipboard";
            ClipboardManager cm=getTargetContext().getSystemService(ClipboardManager.class);
            if(!cm.hasPrimaryClip() || !cm.getPrimaryClipDescription().getExtras().getBoolean("android.content.extra.IS_SENSITIVE") ||
              !new JSONArray("["+second+"]").getString(0).contentEquals(cm.getPrimaryClip().getItemAt(0).getText()))throw new AssertionError("clipboard");
            checks++;
            runOnMainSync(()->activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE));
            check("landscape","innerWidth>innerHeight && $('out').value==="+second+" && document.documentElement.scrollWidth<=innerWidth+1");
            runOnMainSync(()->activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
            check("portrait","innerHeight>innerWidth && $('out').value==="+second);
            stage="background";
            runOnMainSync(()->activity.moveTaskToBack(true));
            SystemClock.sleep(1300);
            if(activity.hasWindowFocus())throw new AssertionError("focus");
            Intent resume=getTargetContext().getPackageManager().getLaunchIntentForPackage(getTargetContext().getPackageName());
            resume.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            getTargetContext().startActivity(resume);
            SystemClock.sleep(1400);
            check("resume","document.visibilityState==='visible' && $('out').value==="+second);
            tap("regen");
            check("after resume","$('out').value!=="+second+" && historyList.length===3");
            tap("reset");
            check("reset","!$('out').value && !tags.length && !$('scenario').value");
            stage="catalog";
            check("all scenarios","$('scenario').options.length===10");
            result=Activity.RESULT_OK;
            stage="OK";
        }catch(Throwable failure){out.putString("failure",failure.getClass().getSimpleName());
            if ("ready".equals(stage)) try {
                out.putString("state",js("[document.readyState,document.location.protocol,document.body?.children.length,!!document.getElementById('studio'),document.scripts.length,typeof selectBranch,typeof active,document.body?.innerText.match(/ERR_[A-Z_]+/)?.[0]]"));
            } catch (Exception unavailable) {out.putString("state","unreachable");}}
        out.putString("stage",stage);
        out.putInt("checks",checks);
        finish(result,out);
    }
}