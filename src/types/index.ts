export type DeckId = 'A' | 'B';
export type TransitionType = 'fade' | 'bass' | 'echo' | 'cut';

export interface Track {
  id: string;
  title: string;
  artist: string;
  duration: number;
  bpm: number | null;
  beatOffset: number;
  camelot: string | null;
  peaks: number[];
  album?: string;
  folder?: string;
  /** Sonoridad media (RMS), 0 a 1 */
  energy?: number;
  addedAt?: number;
  plays?: number;
  favorite?: boolean;
  /** Contenido de un archivo .lrc */
  lyrics?: string;
  cover?: Blob;
  /** Web: copia del audio guardada en IndexedDB */
  file?: Blob;
  /** Android: content:// de MediaStore (no se duplica el audio) */
  uri?: string;
}

export interface Transition {
  /** "idSaliente>idEntrante" */
  key: string;
  mode: 'auto' | 'custom';
  /** Segundos antes del final en que entra la siguiente */
  seconds: number;
  type: TransitionType;
  bars?: number;
  /** Segundo de la saliente donde empieza la mezcla */
  outStart?: number;
  /** Segundo de la entrante desde el que arranca */
  inStart?: number;
}

export const transitionKey = (from: string, to: string) => `${from}>${to}`;

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
}

export interface Settings {
  crossfade: number;
  eq: number[];
  preset: string;
  normalize: boolean;
  /** Tono fijo del color principal; sin valor sigue a la carátula */
  accent?: number | null;
  pureBlack?: boolean;
  coverStyle?: 'square' | 'vinyl' | 'cassette';
  visualizer?: 'off' | 'bars' | 'wave' | 'circle';
  userName?: string;
  autoMix?: boolean;
  shake?: boolean;
  alarm?: { time: string; trackId: string } | null;
}

export type Repeat = 'off' | 'all' | 'one';
