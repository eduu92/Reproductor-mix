package com.eduu92.reproductormix;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/** Toca la canción elegida subiendo el volumen poco a poco. */
public class AlarmService extends Service {

    private static final String CHANNEL = "alarm";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private float volume = 0.05f;

    private final Runnable rise = new Runnable() {
        @Override
        public void run() {
            if (player == null) return;
            volume = Math.min(1f, volume + 0.025f);
            player.setVolume(volume, volume);
            if (volume < 1f) handler.postDelayed(this, 1000);
        }
    };

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || "stop".equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        showNotification(intent.getStringExtra("title"));
        String uri = intent.getStringExtra("uri");
        release();
        if (uri == null || !play(Uri.parse(uri))) {
            play(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM));
        }
        handler.postDelayed(this::stopSelf, 10 * 60 * 1000L);
        return START_NOT_STICKY;
    }

    private boolean play(Uri uri) {
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
            player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            player.setDataSource(this, uri);
            player.setLooping(true);
            player.prepare();
            volume = 0.05f;
            player.setVolume(volume, volume);
            player.start();
            handler.post(rise);
            return true;
        } catch (Exception error) {
            release();
            return false;
        }
    }

    private void showNotification(String title) {
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, "Alarma", NotificationManager.IMPORTANCE_HIGH));
        }
        PendingIntent stop = PendingIntent.getService(this, 12,
            new Intent(this, AlarmService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL)
            : new Notification.Builder(this);
        Notification notification = builder
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Alarma")
            .setContentText(title)
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_pause, "Detener", stop).build())
            .build();
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(2, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(2, notification);
        }
    }

    private void release() {
        handler.removeCallbacksAndMessages(null);
        if (player != null) player.release();
        player = null;
    }

    @Override
    public void onDestroy() {
        release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
