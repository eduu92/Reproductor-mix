import Dexie, { type Table } from 'dexie';
import type { Track, Transition } from '../types';

class Library extends Dexie {
  tracks!: Table<Track, string>;
  transitions!: Table<Transition, string>;
  settings!: Table<{ key: string; value: string[] }, string>;

  constructor() {
    super('reproductor-mix');
    this.version(1).stores({ tracks: 'id', transitions: 'key', settings: 'key' });
  }
}

export const db = new Library();

export async function loadLibrary() {
  const [tracks, transitions, order] = await Promise.all([
    db.tracks.toArray(),
    db.transitions.toArray(),
    db.settings.get('order'),
  ]);
  const position = new Map((order?.value ?? []).map((id, i) => [id, i]));
  tracks.sort((a, b) => (position.get(a.id) ?? 1e9) - (position.get(b.id) ?? 1e9));
  return { tracks, transitions };
}

export const saveOrder = (tracks: Track[]) =>
  db.settings.put({ key: 'order', value: tracks.map((t) => t.id) });
