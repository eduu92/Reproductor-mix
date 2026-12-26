import { useState } from 'react';
import type { Player } from '../hooks/usePlayer';
import { isAndroid, Music } from '../native/music';

export function AlarmSettings({ player }: { player: Player }) {
  const alarm = player.settings.alarm;
  const [time, setTime] = useState(alarm?.time ?? '07:00');
  const [trackId, setTrackId] = useState(alarm?.trackId ?? '');
  const [message, setMessage] = useState('');

  if (!isAndroid) return <p className="text-xs text-neutral-500">La alarma musical solo funciona en la app de Android.</p>;

  const activate = async () => {
    const [hours, minutes] = time.split(':').map(Number);
    const next = new Date();
    next.setHours(hours, minutes, 0, 0);
    if (next.getTime() <= Date.now()) next.setDate(next.getDate() + 1);
    const track = player.tracks.find((t) => t.id === trackId);
    try {
      await Music.requestAccess();
      await Music.setAlarm({ time: next.getTime(), uri: track?.uri, title: track?.title ?? 'Alarma' });
      player.updateSettings({ alarm: { time, trackId } });
      setMessage(`Alarma lista para ${next.toLocaleString('es', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.`);
    } catch {
      setMessage('No se pudo programar la alarma.');
    }
  };

  const cancel = async () => {
    await Music.cancelAlarm();
    player.updateSettings({ alarm: null });
    setMessage('Alarma desactivada.');
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Hora de la alarma" className="rounded-xl bg-neutral-800 px-3 py-2 [color-scheme:dark]" />
        <select value={trackId} onChange={(e) => setTrackId(e.target.value)} aria-label="Canción de la alarma" className="min-w-0 flex-1 rounded-xl bg-neutral-800 px-3 text-sm">
          <option value="">Sonido del teléfono</option>
          {player.tracks.filter((t) => t.uri).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={activate} className="flex-1 rounded-full bg-[var(--accent)] py-2 text-sm font-bold text-black">Activar alarma</button>
        {alarm && <button type="button" onClick={cancel} className="rounded-full bg-neutral-800 px-4 text-sm">Desactivar</button>}
      </div>
      <p role="status" className="text-xs text-neutral-400">{message || (alarm ? `Programada: ${alarm.time} (una vez)` : 'Suena una vez, con volumen que sube poco a poco.')}</p>
    </div>
  );
}
