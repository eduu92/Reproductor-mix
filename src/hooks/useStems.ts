import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import type { AudioEngine } from '../audio/AudioEngine';
import { combineStems, renderMix } from '../audio/stems';
import { isAndroid, Music } from '../native/music';
import { loadStems, separate } from '../services/stemSeparationService';
import type { Track } from '../types';

export interface Mixer {
  trackId: string;
  levels: number[];
  muted: boolean[];
  solo: number | null;
}

const fresh = (trackId: string): Mixer => ({ trackId, levels: [1, 1, 1, 1], muted: [false, false, false, false], solo: null });

const gainsOf = (m: Mixer) => m.levels.map((level, i) => (m.solo !== null ? (m.solo === i ? level : 0) : m.muted[i] ? 0 : level));

export function useStems(engineRef: MutableRefObject<AudioEngine | null>, getEngine: () => AudioEngine, refresh: () => void) {
  const [mixer, setMixer] = useState<Mixer>(fresh(''));
  const [job, setJob] = useState<{ trackId: string; percent: number; label: string } | null>(null);
  const [error, setError] = useState('');
  const [available, setAvailable] = useState<Record<string, boolean>>({});
  const working = useRef(false);

  const check = useCallback(async (trackId: string) => {
    const found = !!(await loadStems(trackId));
    setAvailable((all) => ({ ...all, [trackId]: found }));
  }, []);

  /** Cambia la canción que suena por sus 4 pistas, en el mismo punto */
  const activate = useCallback(
    async (track: Track) => {
      const engine = engineRef.current;
      if (!engine || engine.track?.id !== track.id || engine.stemBuffer || engine.mix || working.current) return;
      working.current = true;
      try {
        const files = await loadStems(track.id);
        if (!files) return;
        const buffer = await combineStems(files);
        // Puede que la canción haya cambiado mientras se decodificaba
        if (engine.track?.id !== track.id || engine.mix) return;
        engine.setFocus(0);
        engine.setKaraoke(false);
        engine.setStemLevels([1, 1, 1, 1]);
        engine.replaceBuffer(buffer);
        setMixer(fresh(track.id));
        refresh();
      } catch {
        setError('No se pudieron abrir las pistas guardadas.');
      } finally {
        working.current = false;
      }
    },
    [engineRef, refresh],
  );

  const change = useCallback(
    (next: Mixer) => {
      setMixer(next);
      getEngine().setStemLevels(gainsOf(next));
    },
    [getEngine],
  );

  const start = useCallback(
    async (track: Track) => {
      if (job) return;
      setError('');
      setJob({ trackId: track.id, percent: 0, label: 'Preparando…' });
      try {
        await separate(track, (percent, label) => setJob({ trackId: track.id, percent, label }));
        setAvailable((all) => ({ ...all, [track.id]: true }));
      } catch (problem) {
        setError(problem instanceof Error && problem.message !== 'Failed to fetch' ? problem.message : 'Sin conexión con Replicate.');
      }
      setJob(null);
    },
    [job],
  );

  const setFocus = useCallback((value: number) => { engineRef.current?.setFocus(value); refresh(); }, [engineRef, refresh]);

  const exportMix = useCallback(
    async (track: Track): Promise<string> => {
      const buffer = engineRef.current?.stemBuffer;
      if (!buffer) return 'Primero reproduce las pistas.';
      const wav = renderMix(buffer, gainsOf(mixer));
      const name = `${track.title.replace(/[^\p{L}\p{N} _-]/gu, '')} mezcla.wav`;
      if (isAndroid) {
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(wav);
        });
        await Music.saveTone({ name, data, music: true });
        return 'Guardada en Music/ReproductorMix.';
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(wav);
      link.download = name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      return 'Mezcla descargada.';
    },
    [engineRef, mixer],
  );

  return {
    mixer, job, error, available, check, activate, change, start, setFocus, exportMix,
    fresh,
    active: !!engineRef.current?.stemBuffer,
    focus: engineRef.current?.focus ?? 0,
  };
}
