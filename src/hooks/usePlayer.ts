import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeTrack } from '../audio/analyze';
import { MixEngine } from '../audio/engine';
import { smartSort } from '../audio/smartSort';
import { planSync } from '../audio/sync';
import { db, loadLibrary, saveOrder } from '../data/db';
import { isAndroid, Music, readSong, type MediaAction } from '../native/music';
import { transitionKey, type Track, type Transition } from '../types';

const AUTO_LEAD = 10;
const AUTO_SECONDS = 8;

export interface PlayerState {
  currentId: string | null;
  playing: boolean;
  position: number;
  mixing: boolean;
  fader: number;
}

const idle: PlayerState = { currentId: null, playing: false, position: 0, mixing: false, fader: 0 };

export function usePlayer() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [transitions, setTransitions] = useState<Record<string, Transition>>({});
  const [state, setState] = useState<PlayerState>(idle);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const engineRef = useRef<MixEngine | null>(null);
  const tracksRef = useRef<Track[]>([]);
  const transitionsRef = useRef<Record<string, Transition>>({});
  const nextRef = useRef<{ id: string; buffer: AudioBuffer } | null>(null);
  const preparing = useRef<string | null>(null);
  const notified = useRef('');
  const request = useRef(0);
  tracksRef.current = tracks;
  transitionsRef.current = transitions;

  const decode = useCallback(async (engine: MixEngine, track: Track) => {
    const blob = track.uri ? await readSong(track.uri) : track.file;
    if (!blob) throw new Error('Archivo no disponible');
    return engine.ctx.decodeAudioData(await blob.arrayBuffer());
  }, []);

  const nextOf = useCallback((id: string | undefined) => {
    const list = tracksRef.current;
    const index = list.findIndex((t) => t.id === id);
    return index >= 0 ? list[index + 1] : undefined;
  }, []);

  const refresh = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const track = engine.track;
    setState({
      currentId: track?.id ?? null,
      playing: engine.playing,
      position: engine.position,
      mixing: engine.mix !== null,
      fader: engine.faderView,
    });
    if (isAndroid && track) {
      const signature = `${track.id}|${engine.playing}`;
      if (signature !== notified.current) {
        notified.current = signature;
        void Music.update({ title: track.title, artist: track.artist, playing: engine.playing });
      }
    }
  }, []);

  const playTrack = useCallback(
    async (id: string) => {
      const engine = engineRef.current ?? (engineRef.current = new MixEngine());
      const track = tracksRef.current.find((t) => t.id === id);
      if (!track) return;
      // Reanuda dentro del gesto del usuario
      void engine.ctx.resume();
      const token = ++request.current;
      try {
        setStatus(`Cargando ${track.title}…`);
        const buffer = await decode(engine, track);
        // El usuario ya eligió otra canción mientras se decodificaba
        if (token !== request.current) return;
        engine.onEnded = () => {
          const next = nextOf(engine.track?.id);
          if (next) void playTrack(next.id);
          else refresh();
        };
        await engine.load(track, buffer);
        setStatus('');
      } catch {
        setStatus(`No se pudo reproducir "${track.title}".`);
      }
      refresh();
    },
    [decode, nextOf, refresh],
  );

  const mixIntoNext = useCallback(
    (seconds?: number) => {
      const engine = engineRef.current;
      const current = engine?.track;
      const next = nextOf(current?.id);
      const ready = nextRef.current;
      if (!engine || !current || !next || ready?.id !== next.id) return false;
      const custom = transitionsRef.current[transitionKey(current.id, next.id)];
      const isCustom = custom?.mode === 'custom';
      const type = isCustom ? custom.type : planSync(current.bpm, next.bpm).synced ? 'bass' : 'fade';
      return engine.startMix(next, ready.buffer, type, seconds ?? (isCustom ? custom.seconds : AUTO_SECONDS));
    },
    [nextOf],
  );

  // Reloj del reproductor: precarga la siguiente y dispara las transiciones
  useEffect(() => {
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine?.track) return;
      engine.tick();
      const current = engine.track;
      const next = nextOf(current?.id);
      if (current && next && !engine.mix) {
        if (nextRef.current?.id !== next.id) {
          if (preparing.current !== next.id) {
            preparing.current = next.id;
            decode(engine, next)
              .then((buffer) => (nextRef.current = { id: next.id, buffer }))
              .catch(() => setStatus(`No se pudo preparar "${next.title}".`));
          }
        } else if (engine.playing) {
          const custom = transitionsRef.current[transitionKey(current.id, next.id)];
          const lead = custom?.mode === 'custom' ? custom.seconds : AUTO_LEAD;
          if (engine.remaining <= lead) mixIntoNext();
        }
      }
      refresh();
    }, 200);
    return () => window.clearInterval(timer);
  }, [decode, mixIntoNext, nextOf, refresh]);

  useEffect(() => {
    void loadLibrary().then(({ tracks: saved, transitions: rows }) => {
      setTracks(saved);
      setTransitions(Object.fromEntries(rows.map((r) => [r.key, r])));
    });
  }, []);

  const importSongs = useCallback(
    async (songs: { id: string; name: string; uri?: string; file?: Blob }[]) => {
      setBusy(true);
      const known = new Set(tracksRef.current.map((t) => t.id));
      const fresh = songs.filter((s) => !known.has(s.id));
      let list = tracksRef.current;
      let failed = 0;
      for (const [i, song] of fresh.entries()) {
        setStatus(`Analizando ${i + 1} de ${fresh.length}: ${song.name}`);
        try {
          const blob = song.file ?? (await readSong(song.uri as string));
          const track: Track = {
            ...(await analyzeTrack(song.id, song.name, blob)),
            ...(song.uri ? { uri: song.uri } : { file: song.file }),
          };
          await db.tracks.put(track);
          list = [...list, track];
          tracksRef.current = list;
          setTracks(list);
        } catch {
          failed++;
        }
      }
      await saveOrder(list);
      setStatus(`${fresh.length - failed} canciones nuevas${failed ? `, ${failed} no se pudieron leer` : ''}.`);
      setBusy(false);
    },
    [],
  );

  const addFiles = useCallback(
    (files: FileList) => {
      const songs = Array.from(files)
        .filter((f) => /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(f.name))
        .map((f) => ({ id: `${f.name}-${f.size}`, name: f.name, file: f }));
      void importSongs(songs);
    },
    [importSongs],
  );

  const scanPhone = useCallback(async () => {
    try {
      const { granted } = await Music.requestAccess();
      if (!granted) return setStatus('Sin permiso no puedo leer tu música. Actívalo en Ajustes de Android.');
      const { songs } = await Music.scan();
      if (!songs.length) return setStatus('No encontré audio en Music/ ni en Download/.');
      await importSongs(songs);
    } catch {
      setStatus('No se pudo escanear el teléfono.');
    }
  }, [importSongs]);

  const sort = useCallback(() => {
    const sorted = smartSort(tracksRef.current, engineRef.current?.track?.id ?? null);
    setTracks(sorted);
    nextRef.current = null;
    preparing.current = null;
    void saveOrder(sorted);
  }, []);

  const saveTransition = useCallback((transition: Transition) => {
    setTransitions((all) => ({ ...all, [transition.key]: transition }));
    void db.transitions.put(transition);
  }, []);

  const toggle = useCallback(async () => {
    const engine = engineRef.current;
    if (engine?.track && engine.position < engine.track.duration && engine.remaining !== Infinity) {
      await engine.togglePause();
      refresh();
    } else {
      const id = engine?.track?.id ?? tracksRef.current[0]?.id;
      if (id) await playTrack(id);
    }
  }, [playTrack, refresh]);

  const skip = useCallback(
    (step: 1 | -1) => {
      const list = tracksRef.current;
      const index = list.findIndex((t) => t.id === engineRef.current?.track?.id);
      const target = list[index + step];
      if (target) void playTrack(target.id);
    },
    [playTrack],
  );

  // Botones de la notificación de Android
  useEffect(() => {
    if (!isAndroid) return;
    const handle = Music.addListener('action', ({ action }: { action: MediaAction }) => {
      const engine = engineRef.current;
      if (action === 'next') skip(1);
      else if (action === 'previous') skip(-1);
      else if (engine && (action === 'play') !== engine.playing) void toggle();
    });
    return () => void handle.then((h) => h.remove());
  }, [skip, toggle]);

  const seek = useCallback((s: number) => engineRef.current?.seek(s), []);
  const setFader = useCallback((v: number) => engineRef.current?.setFader(v), []);
  const mixNow = useCallback(() => {
    if (!mixIntoNext()) setStatus('La siguiente canción todavía no está lista.');
  }, [mixIntoNext]);

  return {
    tracks, transitions, state, status, busy,
    addFiles, scanPhone, sort, saveTransition, playTrack, toggle, skip, seek, setFader, mixNow,
  };
}

export type Player = ReturnType<typeof usePlayer>;
