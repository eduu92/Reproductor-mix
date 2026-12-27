import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface DeviceSong {
  id: string;
  name: string;
  uri: string;
  folder: string;
}

export type MediaAction = 'play' | 'pause' | 'next' | 'previous';

interface MusicPlugin {
  requestAccess(): Promise<{ granted: boolean }>;
  scan(): Promise<{ songs: DeviceSong[] }>;
  update(options: { title: string; artist: string; playing: boolean; art?: string }): Promise<void>;
  stop(): Promise<void>;
  setAlarm(options: { time: number; uri?: string; title: string }): Promise<void>;
  cancelAlarm(): Promise<void>;
  saveTone(options: { name: string; data: string; music?: boolean }): Promise<void>;
  uploadAudio(options: { token: string; name: string; uri?: string; data?: string }): Promise<{ url: string }>;
  addListener(event: 'action', handler: (data: { action: MediaAction }) => void): Promise<PluginListenerHandle>;
}

/** Plugin propio: ver native/android */
export const Music = registerPlugin<MusicPlugin>('Music');

export const isAndroid = Capacitor.getPlatform() === 'android';

export async function readSong(uri: string): Promise<Blob> {
  const response = await fetch(Capacitor.convertFileSrc(uri));
  if (!response.ok) throw new Error(`No se pudo leer el archivo (${response.status})`);
  return response.blob();
}
