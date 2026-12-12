package com.luxcima.kanakku;

// Lets the Kanakku web page start and stop background listening, and collect Gemini's answers.
// © 2026 Luxcima L.

import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;

@CapacitorPlugin(
    name = "ShopListener",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "notifications", strings = { "android.permission.POST_NOTIFICATIONS" })
    }
)
public class ShopListenerPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) { requestPermissionForAliases(new String[] { "microphone", "notifications" }, call, "afterPermission"); return; }
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) { requestPermissionForAlias("notifications", call, "afterPermission"); return; }
        begin(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) { call.reject("Microphone permission is needed for Shop Mode."); return; }
        begin(call);   // works even if the notification permission was refused (Android still runs the service)
    }

    private void begin(PluginCall call) {
        String origin = call.getString("origin", "");
        if (origin == null || !origin.startsWith("https://")) { call.reject("Bad origin"); return; }
        Intent i = new Intent(getContext(), ShopListenService.class);
        i.putExtra("origin", origin);
        i.putExtra("products", call.getString("products", "[]"));
        Integer sec = call.getInt("pieceSec", 30); i.putExtra("pieceSec", sec == null ? 30 : sec);
        Boolean cap = call.getBoolean("captions", false); i.putExtra("captions", cap != null && cap);
        i.putExtra("captionLang", call.getString("captionLang", "en-IN"));
        ContextCompat.startForegroundService(getContext(), i);
        JSObject r = new JSObject(); r.put("started", true); call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Intent i = new Intent(getContext(), ShopListenService.class).setAction(ShopListenService.ACTION_STOP);
        getContext().startService(i);
        call.resolve();
    }

    // "Process now": the piece recorded so far goes to Gemini at once; the next piece starts straight away.
    @PluginMethod
    public void flush(PluginCall call) {
        Intent i = new Intent(getContext(), ShopListenService.class).setAction(ShopListenService.ACTION_FLUSH);
        getContext().startService(i);
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        SharedPreferences p = getContext().getSharedPreferences(ShopListenService.PREFS, android.content.Context.MODE_PRIVATE);
        JSObject r = new JSObject();
        r.put("running", ShopListenService.running);
        r.put("startedAt", ShopListenService.startedAt);
        r.put("finished", p.getBoolean("finished", false));
        r.put("uploading", ShopListenService.inFlight.get());
        call.resolve(r);
    }

    // Live captions: the words the phone's speech recognizer heard so far (shown while Shop Mode listens).
    @PluginMethod
    public void captions(PluginCall call) {
        JSObject r = new JSObject();
        JSArray f = new JSArray();
        synchronized (ShopListenService.capFinal) { for (String t : ShopListenService.capFinal) f.put(t); }
        r.put("final", f);
        r.put("live", ShopListenService.capLive);
        r.put("error", ShopListenService.capError);
        r.put("supported", Build.VERSION.SDK_INT >= 33);
        call.resolve(r);
    }

    // Hands over (and clears) the pieces Gemini has answered since the last call.
    @PluginMethod
    public void drain(PluginCall call) {
        synchronized (ShopListenService.class) {
            SharedPreferences p = getContext().getSharedPreferences(ShopListenService.PREFS, android.content.Context.MODE_PRIVATE);
            String q = p.getString("queue", "[]");
            p.edit().putString("queue", "[]").apply();
            JSObject r = new JSObject();
            try { r.put("pieces", new JSArray(new JSONArray(q).toString())); } catch (Exception e) { r.put("pieces", new JSArray()); }
            r.put("running", ShopListenService.running);
            r.put("uploading", ShopListenService.inFlight.get());
            r.put("finished", p.getBoolean("finished", false));
            call.resolve(r);
        }
    }
}
