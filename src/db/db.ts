import Dexie, { type Table } from 'dexie';
import type { StemFiles } from '../audio/stems';
import type { Playlist, Settings, Transition, Track } from '../types';

class Library extends Dexie {
  tracks!: Table<Track, string>;
  transitions!: Table<Transition, string>;
  settings!: Table<{ key: string; value: Settings }, string>;
  playlists!: Table<Playlist, string>;
  stems!: Table<StemFiles & { trackId: string }, string>;

  constructor() {
    super('reproductor-mix');
    this.version(1).stores({ tracks: 'id', transitions: 'key', settings: 'key' });
    this.version(2).stores({ playlists: 'id' });
    this.version(3).stores({ stems: 'trackId' });
  }
}

export const db = new Library();

export const defaultSettings: Settings = { crossfade: 8, eq: [0, 0, 0, 0, 0], preset: 'Normal', normalize: true };

export async function loadLibrary() {
  const [tracks, transitions, playlists, saved] = await Promise.all([
    db.tracks.toArray(),
    db.transitions.toArray(),
    db.playlists.toArray(),
    db.settings.get('audio'),
  ]);
  return { tracks, transitions, playlists, settings: saved?.value ?? defaultSettings };
}
