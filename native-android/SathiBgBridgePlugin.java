package com.ankit.saathi;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "SathiBg",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class SathiBgBridgePlugin extends Plugin {
    private void startBgServiceInternal(PluginCall call) {
        try {
            Intent intent = new Intent(getContext(), SathiBgService.class).setAction(SathiBgService.ACTION_START);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve(new JSObject().put("running", true));
        } catch (Exception e) { call.reject("Failed to start background service: " + e.getMessage()); }
    }

    @PermissionCallback
    private void permCallback(PluginCall call) { startBgServiceInternal(call); }

    @PluginMethod
    public void configure(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(SathiBgService.PREFS_NAME, Context.MODE_PRIVATE);
        SharedPreferences.Editor ed = prefs.edit();
        if (call.hasOption("geminiKey")) ed.putString("geminiKey", call.getString("geminiKey", ""));
        if (call.hasOption("bridgeUrl")) ed.putString("bridgeUrl", call.getString("bridgeUrl", "http://127.0.0.1:8787/run"));
        if (call.hasOption("bridgeToken")) ed.putString("bridgeToken", call.getString("bridgeToken", "sathi-termux-1234"));
        ed.apply();
        call.resolve(new JSObject().put("ok", true));
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "permCallback");
            return;
        }
        startBgServiceInternal(call);
    }

    @PluginMethod
    public void listen(PluginCall call) {
        try {
            Intent intent = new Intent(getContext(), SathiBgService.class).setAction(SathiBgService.ACTION_LISTEN);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) { call.reject("Failed to trigger mic: " + e.getMessage()); }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try {
            getContext().startService(new Intent(getContext(), SathiBgService.class).setAction(SathiBgService.ACTION_STOP));
            call.resolve(new JSObject().put("running", false));
        } catch (Exception e) { call.reject("Failed to stop: " + e.getMessage()); }
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(new JSObject()
            .put("running", SathiBgService.isRunning)
            .put("accessibility", SathiAccessibilityService.isConnected()));
    }

    @PluginMethod
    public void openAccessibility(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) { call.reject("Cannot open Accessibility: " + e.getMessage()); }
    }
}
