// Copia el código nativo y declara permisos en el proyecto generado por Capacitor
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const app = 'android/app/src/main';
const java = `${app}/java/com/eduu92/reproductormix`;
for (const file of ['MainActivity.java', 'MusicPlugin.java', 'PlaybackService.java', 'AlarmService.java']) {
  copyFileSync(`native/android/${file}`, `${java}/${file}`);
}

const path = `${app}/AndroidManifest.xml`;
let manifest = readFileSync(path, 'utf8');
if (!manifest.includes('PlaybackService')) {
  const permissions = [
    'android.permission.READ_MEDIA_AUDIO',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.FOREGROUND_SERVICE',
    'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
    'android.permission.WAKE_LOCK',
    'android.permission.USE_EXACT_ALARM',
  ]
    .map((name) => `    <uses-permission android:name="${name}" />`)
    .concat(
      '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
      '    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />',
    )
    .join('\n');
  manifest = manifest
    .replace('</application>', '    <service android:name=".PlaybackService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n' +
      '    <service android:name=".AlarmService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n    </application>')
    .replace('</manifest>', `${permissions}\n</manifest>`);
  writeFileSync(path, manifest);
}
console.log('Android configurado');
