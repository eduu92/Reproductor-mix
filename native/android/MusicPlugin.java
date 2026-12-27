package com.eduu92.reproductormix;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.os.Environment;
import android.util.Base64;
import java.io.OutputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;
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
        boolean music = Boolean.TRUE.equals(call.getBoolean("music", false));
        values.put(MediaStore.Audio.Media.RELATIVE_PATH,
            music ? Environment.DIRECTORY_MUSIC + "/ReproductorMix" : Environment.DIRECTORY_RINGTONES);
        values.put(MediaStore.Audio.Media.IS_RINGTONE, !music);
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

    /** Sube el audio a Replicate (multipart), sin las restricciones CORS del navegador. */
    @PluginMethod
    public void uploadAudio(PluginCall call) {
        new Thread(() -> {
            String boundary = "mix" + System.currentTimeMillis();
            String name = call.getString("name", "audio.mp3").replaceAll("[^A-Za-z0-9._-]", "_");
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL("https://api.replicate.com/v1/files").openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(30000);
                connection.setReadTimeout(120000);
                connection.setDoOutput(true);
                connection.setChunkedStreamingMode(64 * 1024);
                connection.setRequestProperty("Authorization", "Bearer " + call.getString("token", ""));
                connection.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
                try (OutputStream out = connection.getOutputStream()) {
                    out.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"content\"; filename=\""
                        + name + "\"\r\nContent-Type: application/octet-stream\r\n\r\n").getBytes("UTF-8"));
                    String uri = call.getString("uri");
                    if (uri != null) {
                        try (InputStream in = getContext().getContentResolver().openInputStream(Uri.parse(uri))) {
                            byte[] chunk = new byte[64 * 1024];
                            int read;
                            while ((read = in.read(chunk)) != -1) out.write(chunk, 0, read);
                        }
                    } else {
                        out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
                    }
                    out.write(("\r\n--" + boundary + "--\r\n").getBytes("UTF-8"));
                }
                int status = connection.getResponseCode();
                if (status >= 300) {
                    call.reject("HTTP " + status);
                    return;
                }
                ByteArrayOutputStream body = new ByteArrayOutputStream();
                try (InputStream in = connection.getInputStream()) {
                    byte[] chunk = new byte[4096];
                    int read;
                    while ((read = in.read(chunk)) != -1) body.write(chunk, 0, read);
                }
                JSObject result = new JSObject();
                result.put("url", new JSONObject(body.toString("UTF-8")).getJSONObject("urls").getString("get"));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("No se pudo subir el audio", error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }
}
