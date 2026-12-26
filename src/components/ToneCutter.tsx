import { useState } from 'react';
import { cutToWav } from '../audio/wav';
import { formatTime } from '../format';
import type { Player } from '../hooks/usePlayer';
import { isAndroid, Music } from '../native/music';
import type { Track } from '../types';
import { Sheet } from './Sheet';

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export function ToneCutter({ track, player, onClose }: { track: Track; player: Player; onClose: () => void }) {
  const [start, setStart] = useState(0);
  const [seconds, setSeconds] = useState(Math.min(30, Math.floor(track.duration)));
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const last = Math.max(0, Math.floor(track.duration - seconds));

  const save = async () => {
    setBusy(true);
    setMessage('Recortando…');
    try {
      const wav = cutToWav(await player.decodeTrack(track), start, seconds);
      const name = `${track.title.replace(/[^\p{L}\p{N} _-]/gu, '')} tono.wav`;
      if (isAndroid) {
        await Music.saveTone({ name, data: await toBase64(wav) });
        setMessage('Guardado en Ringtones. Elígelo en Ajustes de Android, Sonido.');
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(wav);
        link.download = name;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        setMessage('Tono descargado.');
      }
    } catch {
      setMessage('No se pudo crear el tono.');
    }
    setBusy(false);
  };

  return (
    <Sheet title={`Tono: ${track.title}`} onClose={onClose}>
      <label className="block text-sm">
        Empieza en <b>{formatTime(start)}</b>
        <input type="range" min={0} max={last} value={Math.min(start, last)} onChange={(e) => setStart(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
      </label>
      <label className="mt-3 block text-sm">
        Dura <b>{seconds} s</b>
        <input type="range" min={5} max={Math.min(40, Math.floor(track.duration))} value={seconds} onChange={(e) => { const next = Number(e.target.value); setSeconds(next); setStart(Math.min(start, Math.max(0, Math.floor(track.duration - next)))); }} className="w-full accent-[var(--accent)]" />
      </label>
      <button type="button" onClick={save} disabled={busy} className="mt-4 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-black disabled:opacity-40">Guardar tono</button>
      <p role="status" className="mt-2 text-center text-xs text-neutral-400">{message}</p>
    </Sheet>
  );
}
