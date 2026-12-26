package com.eduu92.reproductormix;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.os.Environment;
import android.util.Base64;
import java.io.OutputStream;
import android.content.ContentUris;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "Music",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class MusicPlugin extends Plugin {

    static MusicPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    static void emit(String action) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("action", action);
        instance.notifyListeners("action", data);
    }

    private String readAlias() {
        return Build.VERSION.SDK_INT >= 33 ? "audio" : "storage";
    }

    @PluginMethod
    public void requestAccess(PluginCall call) {
        String[] aliases = Build.VERSION.SDK_INT >= 33
            ? new String[] { "audio", "notifications" }
            : new String[] { "storage" };
        requestPermissionForAliases(aliases, call, "accessDone");
    }

    @PermissionCallback
    private void accessDone(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", getPermissionState(readAlias()) == PermissionState.GRANTED);
        call.resolve(result);
    }

    @PluginMethod
    public void scan(PluginCall call) {
        Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String[] columns = {
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.DATA
        };
        String where = MediaStore.Audio.Media.DATA + " LIKE ? OR " + MediaStore.Audio.Media.DATA + " LIKE ?";
        String[] args = { "%/Music/%", "%/Download/%" };
        JSArray songs = new JSArray();
        try (Cursor cursor = getContext().getContentResolver().query(collection, columns, where, args, null)) {
            while (cursor != null && cursor.moveToNext()) {
                String name = cursor.getString(1);
                JSObject song = new JSObject();
                song.put("id", name + "-" + cursor.getLong(2));
                song.put("name", name);
                song.put("uri", ContentUris.withAppendedId(collection, cursor.getLong(0)).toString());
                String path = cursor.getString(3);
                String[] parts = path == null ? new String[0] : path.split("/");
                song.put("folder", parts.length > 1 ? parts[parts.length - 2] : "Música");
                songs.put(song);
            }
        } catch (Exception error) {
            call.reject("No se pudo leer la biblioteca", error);
            return;
        }
        JSObject result = new JSObject();
        result.put("songs", songs);
        call.resolve(result);
    }

    @PluginMethod
    public void update(PluginCall call) {
        Intent intent = new Intent(getContext(), PlaybackService.class);
        intent.putExtra("title", call.getString("title", ""));
        intent.putExtra("artist", call.getString("artist", ""));
        intent.putExtra("playing", call.getBoolean("playing", false));
        intent.putExtra("art", call.getString("art", ""));
        try {
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("No se pudo actualizar la notificación", error);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), PlaybackService.class));
        call.resolve();
    }

    private PendingIntent alarmIntent(String uri, String title) {
        Intent intent = new Intent(getContext(), AlarmService.class);
        intent.putExtra("uri", uri);
        intent.putExtra("title", title);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        return Build.VERSION.SDK_INT >= 26
            ? PendingIntent.getForegroundService(getContext(), 10, intent, flags)
            : PendingIntent.getService(getContext(), 10, intent, flags);
    }

    @PluginMethod
    public void setAlarm(PluginCall call) {
        Long time = call.getLong("time");
        if (time == null) {
            Double value = call.getDouble("time");
            if (value == null) {
                call.reject("Falta la hora");
                return;
            }
            time = value.longValue();
        }
        try {
            AlarmManager manager = getContext().getSystemService(AlarmManager.class);
            Intent open = getContext().getPackageManager().getLaunchIntentForPackage(getContext().getPackageName());
            PendingIntent show = PendingIntent.getActivity(getContext(), 11, open, PendingIntent.FLAG_IMMUTABLE);
            manager.setAlarmClock(new AlarmManager.AlarmClockInfo(time, show),
                alarmIntent(call.getString("uri"), call.getString("title", "Alarma")));
            call.resolve();
        } catch (Exception error) {
            call.reject("No se pudo programar la alarma", error);
        }
    }

    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        getContext().getSystemService(AlarmManager.class).cancel(alarmIntent(null, null));
        getContext().stopService(new Intent(getContext(), AlarmService.class));
        call.resolve();
    }

    @PluginMethod
    public void saveTone(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29) {
            call.reject("Guardar tonos requiere Android 10 o superior");
            return;
        }
        ContentValues values = new ContentValues();
        values.put(MediaStore.Audio.Media.DISPLAY_NAME, call.getString("name", "tono.wav"));
        values.put(MediaStore.Audio.Media.MIME_TYPE, "audio/wav");
        values.put(MediaStore.Audio.Media.RELATIVE_PATH, Environment.DIRECTORY_RINGTONES);
        values.put(MediaStore.Audio.Media.IS_RINGTONE, true);
        try {
            Uri item = getContext().getContentResolver()
                .insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, values);
            try (OutputStream out = getContext().getContentResolver().openOutputStream(item)) {
                out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            }
            call.resolve();
        } catch (Exception error) {
            call.reject("No se pudo guardar el tono", error);
        }
    }
}
