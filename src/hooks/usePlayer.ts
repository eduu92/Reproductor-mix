import { useCallback, useEffect, useRef, useState } from 'react';
import type { PadName } from '../audio/pads';
import { useStems } from './useStems';
import { analyzeTrack } from '../audio/analyze';
import { AudioEngine } from '../audio/AudioEngine';
import { smartSort } from '../audio/smartSort';
import { shuffled } from '../audio/sort';
import { planSync } from '../audio/sync';
import { db, defaultSettings, loadLibrary } from '../db/db';
import { isAndroid, Music, readSong, type MediaAction } from '../native/music';
import { notificationArt } from '../utils/artwork';
import { transitionKey, type Playlist, type Repeat, type Settings, type Track, type Transition } from '../types';

export interface PlayerState {
  currentId: string | null;
  playing: boolean;
  position: number;
  mixing: boolean;
  fader: number;
  queue: string[];
  index: number;
  shuffle: boolean;
  repeat: Repeat;
  sleepLeft: number | null;
  loopBeats: number | null;
  karaoke: boolean;
  speed: number;
}

interface Song {
  id: string;
  name: string;
  folder: string;
  uri?: string;
  file?: Blob;
}

export function usePlayer() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [transitions, setTransitions] = useState<Record<string, Transition>>({});
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [, setFrame] = useState(0);

  const engineRef = useRef<AudioEngine | null>(null);
  const data = useRef({ tracks, transitions, settings });
  data.current = { tracks, transitions, settings };
  // La cola vive en una referencia porque el reloj de audio la lee continuamente
  const q = useRef({ ids: [] as string[], original: [] as string[], index: 0, pending: 0, shuffle: false, repeat: 'off' as Repeat });
  const nextBuffer = useRef<{ id: string; buffer: AudioBuffer } | null>(null);
  const preparing = useRef<string | null>(null);
  const request = useRef(0);
  const handovers = useRef(0);
  const sleepAt = useRef<number | null>(null);
  const notified = useRef('');

  const byId = (id: string | undefined) => data.current.tracks.find((t) => t.id === id);
  const refresh = useCallback(() => setFrame((f) => f + 1), []);

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      const engine = new AudioEngine();
      engine.setEq(data.current.settings.eq);
      engine.setNormalizer(data.current.settings.normalize);
      engineRef.current = engine;
    }
    return engineRef.current;
  }, []);

  const decode = useCallback(async (engine: AudioEngine, track: Track) => {
    const blob = track.uri ? await readSong(track.uri) : track.file;
    if (!blob) throw new Error('Archivo no disponible');
    return engine.ctx.decodeAudioData(await blob.arrayBuffer());
  }, []);

  const nextIndex = () => {
    const { ids, index, repeat } = q.current;
    if (repeat === 'one') return index;
    if (index + 1 < ids.length) return index + 1;
    return repeat === 'all' && ids.length ? 0 : -1;
  };

  const countPlay = useCallback((id: string) => {
    const track = data.current.tracks.find((t) => t.id === id);
    if (!track) return;
    const updated = { ...track, plays: (track.plays ?? 0) + 1 };
    setTracks((all) => all.map((t) => (t.id === id ? updated : t)));
    void db.tracks.put(updated);
  }, []);

  const playAt = useCallback(
    async (index: number) => {
      const track = byId(q.current.ids[index]);
      if (!track) return;
      const engine = getEngine();
      void engine.ctx.resume();
      const token = ++request.current;
      try {
        setStatus(`Cargando ${track.title}…`);
        const buffer = await decode(engine, track);
        if (token !== request.current) return;
        engine.onEnded = () => {
          const next = nextIndex();
          if (next >= 0) void playAt(next);
          else refresh();
        };
        q.current.index = index;
        await engine.load(track, buffer);
        countPlay(track.id);
        setStatus('');
      } catch {
        setStatus(`No se pudo reproducir "${track.title}".`);
      }
      refresh();
    },
    [countPlay, decode, getEngine, refresh],
  );

  /** Reproduce una lista empezando por `id` */
  const playList = useCallback(
    (ids: string[], id = ids[0]) => {
      if (!id) return;
      q.current.original = [...ids];
      q.current.ids = q.current.shuffle ? [id, ...shuffled(ids.filter((x) => x !== id))] : [...ids];
      void playAt(q.current.ids.indexOf(id));
    },
    [playAt],
  );

  const mixIntoNext = useCallback((manual = false) => {
    const engine = engineRef.current;
    const current = engine?.track;
    const index = nextIndex();
    const next = byId(q.current.ids[index]);
    const ready = nextBuffer.current;
    if (!engine || !current || !next || ready?.id !== next.id) return false;
    const custom = data.current.transitions[transitionKey(current.id, next.id)];
    const isCustom = custom?.mode === 'custom';
    const type = isCustom ? custom.type : planSync(current.bpm, next.bpm).synced ? 'bass' : 'fade';
    const at = !manual && isCustom && custom.outStart != null ? { out: custom.outStart, in: custom.inStart ?? 0 } : undefined;
    const seconds = isCustom ? custom.seconds : data.current.settings.crossfade;
    const started = engine.startMix(next, ready.buffer, type, seconds, at);
    if (started) q.current.pending = index;
    return started;
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine?.track) return;
      engine.tick();
      if (engine.handovers !== handovers.current) {
        handovers.current = engine.handovers;
        q.current.index = q.current.pending;
        countPlay(engine.track.id);
      }
      if (sleepAt.current) {
        const left = (sleepAt.current - Date.now()) / 1000;
        if (left <= 0) {
          sleepAt.current = null;
          void engine.ctx.suspend().then(() => engine.setOutput(1));
        } else if (left < 30) engine.setOutput(left / 30);
      }
      const current = engine.track;
      const next = byId(q.current.ids[nextIndex()]);
      if (current && next && !engine.mix) {
        const automatic = data.current.settings.autoMix !== false;
        if (nextBuffer.current?.id !== next.id) {
          if (preparing.current !== next.id) {
            preparing.current = next.id;
            decode(engine, next)
              .then((buffer) => (nextBuffer.current = { id: next.id, buffer }))
              .catch(() => setStatus(`No se pudo preparar "${next.title}".`));
          }
        } else if (automatic && engine.playing && !engine.loopBeats) {
          const custom = data.current.transitions[transitionKey(current.id, next.id)];
          const lead = custom?.mode === 'custom' ? custom.seconds : data.current.settings.crossfade + 2;
          const due =
            custom?.mode === 'custom' && custom.outStart != null
              ? engine.position >= custom.outStart - 1.5
              : engine.remaining <= lead;
          if (due) mixIntoNext();
        }
      }
      if (isAndroid && current) {
        const signature = `${current.id}|${engine.playing}`;
        if (signature !== notified.current) {
          notified.current = signature;
          const info = { title: current.title, artist: current.artist, playing: engine.playing };
          void notificationArt(current)
            .catch(() => '')
            .then((art) => {
              // Si mientras tanto cambió la canción o la pausa, este aviso ya no vale
              if (notified.current === signature) void Music.update({ ...info, art });
            });
        }
      }
      refresh();
    }, 200);
    return () => window.clearInterval(timer);
  }, [countPlay, decode, mixIntoNext, refresh]);

  useEffect(() => {
    void loadLibrary().then((saved) => {
      setTracks(saved.tracks);
      setPlaylists(saved.playlists);
      setSettings(saved.settings);
      setTransitions(Object.fromEntries(saved.transitions.map((r) => [r.key, r])));
    });
  }, []);

  const importSongs = useCallback(async (songs: Song[]) => {
    setBusy(true);
    const known = new Set(data.current.tracks.map((t) => t.id));
    const fresh = songs.filter((s) => !known.has(s.id));
    let failed = 0;
    for (const [i, song] of fresh.entries()) {
      setStatus(`Analizando ${i + 1} de ${fresh.length}: ${song.name}`);
      try {
        const blob = song.file ?? (await readSong(song.uri as string));
        const track: Track = {
          ...(await analyzeTrack(song.id, song.name, blob)),
          folder: song.folder,
          ...(song.uri ? { uri: song.uri } : { file: song.file }),
        };
        await db.tracks.put(track);
        setTracks((all) => [...all, track]);
      } catch {
        failed++;
      }
    }
    setStatus(`${fresh.length - failed} canciones nuevas${failed ? `, ${failed} no se pudieron leer` : ''}.`);
    setBusy(false);
  }, []);

  const addFiles = useCallback(
    (files: FileList) => {
      const songs = Array.from(files)
        .filter((f) => /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(f.name))
        .map((f) => ({
          id: `${f.name}-${f.size}`,
          name: f.name,
          folder: f.webkitRelativePath.split('/').slice(-2, -1)[0] || 'Importadas',
          file: f,
        }));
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

  const toggle = useCallback(async () => {
    const engine = engineRef.current;
    if (engine?.track && engine.remaining !== Infinity) {
      await engine.togglePause();
      refresh();
    } else if (q.current.ids.length) await playAt(q.current.index);
    else playList(data.current.tracks.map((t) => t.id));
  }, [playAt, playList, refresh]);

  const skip = useCallback(
    (step: 1 | -1) => {
      const { ids, index } = q.current;
      if (!ids.length) return;
      void playAt((index + step + ids.length) % ids.length);
    },
    [playAt],
  );

  useEffect(() => {
    if (!isAndroid) return;
    const handle = Music.addListener('action', ({ action }: { action: MediaAction }) => {
      if (action === 'next') skip(1);
      else if (action === 'previous') skip(-1);
      else if ((action === 'play') !== engineRef.current?.playing) void toggle();
    });
    return () => void handle.then((h) => h.remove());
  }, [skip, toggle]);

  // ---- Cola ----
  const locked = () => engineRef.current?.mix != null;

  const addToQueue = useCallback(
    (id: string, next: boolean) => {
      const queue = q.current;
      if (!queue.ids.length) return playList([id]);
      const after = (locked() ? queue.pending : queue.index) + 1;
      queue.ids.splice(next ? after : queue.ids.length, 0, id);
      queue.original.push(id);
      setStatus(next ? 'Sonará a continuación.' : 'Añadida a la cola.');
      refresh();
    },
    [playList, refresh],
  );

  const move = useCallback(
    (from: number, to: number) => {
      const queue = q.current;
      if (locked() || to <= queue.index || from <= queue.index || to >= queue.ids.length) return;
      queue.ids.splice(to, 0, ...queue.ids.splice(from, 1));
      refresh();
    },
    [refresh],
  );

  const removeAt = useCallback(
    (at: number) => {
      if (locked() || at <= q.current.index) return;
      q.current.ids.splice(at, 1);
      refresh();
    },
    [refresh],
  );

  const toggleShuffle = useCallback(() => {
    const queue = q.current;
    if (locked()) return;
    queue.shuffle = !queue.shuffle;
    const current = queue.ids[queue.index];
    if (queue.shuffle) {
      queue.ids = [...queue.ids.slice(0, queue.index + 1), ...shuffled(queue.ids.slice(queue.index + 1))];
    } else {
      queue.ids = [...queue.original];
      queue.index = Math.max(0, queue.ids.indexOf(current));
    }
    refresh();
  }, [refresh]);

  const smartShuffle = useCallback(() => {
    const queue = q.current;
    if (locked()) return;
    const upcoming = queue.ids.slice(queue.index).map(byId).filter((t): t is Track => !!t);
    const sorted = smartSort(upcoming, queue.ids[queue.index]).map((t) => t.id);
    queue.ids = [...queue.ids.slice(0, queue.index), ...sorted];
    setStatus('Cola ordenada por ritmo y tonalidad.');
    refresh();
  }, [refresh]);

  const cycleRepeat = useCallback(() => {
    const order: Repeat[] = ['off', 'all', 'one'];
    q.current.repeat = order[(order.indexOf(q.current.repeat) + 1) % order.length];
    refresh();
  }, [refresh]);

  // ---- Biblioteca y ajustes ----
  const patchTrack = useCallback((id: string, changes: Partial<Track>) => {
    const track = data.current.tracks.find((t) => t.id === id);
    if (!track) return;
    const updated = { ...track, ...changes };
    setTracks((all) => all.map((t) => (t.id === id ? updated : t)));
    void db.tracks.put(updated);
  }, []);

  const savePlaylist = useCallback((playlist: Playlist) => {
    setPlaylists((all) => [...all.filter((p) => p.id !== playlist.id), playlist]);
    void db.playlists.put(playlist);
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    setPlaylists((all) => all.filter((p) => p.id !== id));
    void db.playlists.delete(id);
  }, []);

  const saveTransition = useCallback((transition: Transition) => {
    setTransitions((all) => ({ ...all, [transition.key]: transition }));
    void db.transitions.put(transition);
  }, []);

  const updateSettings = useCallback((changes: Partial<Settings>) => {
    const value = { ...data.current.settings, ...changes };
    data.current.settings = value;
    setSettings(value);
    engineRef.current?.setEq(value.eq);
    engineRef.current?.setNormalizer(value.normalize);
    void db.settings.put({ key: 'audio', value });
  }, []);

  const setSleep = useCallback(
    (minutes: number) => {
      sleepAt.current = minutes ? Date.now() + minutes * 60000 : null;
      engineRef.current?.setOutput(1);
      refresh();
    },
    [refresh],
  );

  const decodeTrack = useCallback((track: Track) => decode(getEngine(), track), [decode, getEngine]);
  const pause = useCallback(async () => {
    if (engineRef.current?.playing) await engineRef.current.togglePause();
    refresh();
  }, [refresh]);

  const getAnalyser = useCallback(() => engineRef.current?.analyser ?? null, []);
  const setLoop = useCallback((beats: number | null) => { engineRef.current?.setLoop(beats); refresh(); }, [refresh]);
  const setSpeed = useCallback((rate: number) => { engineRef.current?.setSpeed(rate); refresh(); }, [refresh]);
  const setFilter = useCallback((value: number) => engineRef.current?.setFilter(value), []);

  const pad = useCallback((name: PadName) => engineRef.current?.pad(name), []);
  const setKaraoke = useCallback((on: boolean) => { engineRef.current?.setKaraoke(on); refresh(); }, [refresh]);

  const seek = useCallback((s: number) => engineRef.current?.seek(s), []);
  const setFader = useCallback((v: number) => engineRef.current?.setFader(v), []);
  const mixNow = useCallback(() => {
    if (!mixIntoNext(true)) setStatus('La siguiente canción todavía no está lista.');
  }, [mixIntoNext]);

  const stems = useStems(engineRef, getEngine, refresh);

  const engine = engineRef.current;
  const state: PlayerState = {
    currentId: engine?.track?.id ?? null,
    playing: engine?.playing ?? false,
    position: engine?.position ?? 0,
    mixing: engine?.mix != null,
    fader: engine?.faderView ?? 0,
    queue: q.current.ids,
    index: q.current.index,
    shuffle: q.current.shuffle,
    repeat: q.current.repeat,
    loopBeats: engine?.loopBeats ?? null,
    karaoke: engine?.karaoke ?? false,
    speed: engine?.speed ?? 1,
    sleepLeft: sleepAt.current ? Math.max(0, (sleepAt.current - Date.now()) / 1000) : null,
  };

  return {
    tracks, playlists, transitions, settings, state, status, busy,
    addFiles, scanPhone, playList, playAt, toggle, skip, seek, setFader, mixNow,
    addToQueue, move, removeAt, toggleShuffle, smartShuffle, cycleRepeat, setSleep,
    stems, pad, setKaraoke, getAnalyser, setLoop, setSpeed, setFilter, decodeTrack, pause, patchTrack, savePlaylist, deletePlaylist, saveTransition, updateSettings,
  };
}

export type Player = ReturnType<typeof usePlayer>;
