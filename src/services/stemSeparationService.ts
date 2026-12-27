import { CapacitorHttp } from '@capacitor/core';
import { STEMS, type StemFiles } from '../audio/stems';
import { db } from '../db/db';
import { isAndroid, Music } from '../native/music';
import type { Track } from '../types';

const API = 'https://api.replicate.com/v1';
// cjwbw/demucs
const VERSION = '25a173108cff36ef9f80f854c162d01df9e6528be175794b81158fa03836d953';
const KEY = 'replicate_token';
const TIMEOUT = 10 * 60 * 1000;

export type Progress = (percent: number, label: string) => void;

export function getToken(): string {
  try {
    return localStorage.getItem(KEY) || (import.meta.env.VITE_REPLICATE_API_TOKEN as string | undefined) || '';
  } catch {
    return '';
  }
}

export function saveToken(value: string) {
  try {
    localStorage.setItem(KEY, value.trim());
  } catch {
    // Almacenamiento no disponible
  }
}

function explain(status: number): Error {
  if (status === 401) return new Error('La API Key no es válida.');
  if (status === 402) return new Error('Tu cuenta de Replicate no tiene saldo.');
  if (status === 429) return new Error('Demasiadas solicitudes. Espera un minuto.');
  return new Error(`Replicate respondió con error ${status}.`);
}

/** En Android usa HTTP nativo (la API no admite peticiones directas desde un navegador). */
async function request<T>(url: string, token: string, body?: unknown, binary = false): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body) headers['Content-Type'] = 'application/json';
  const method = body ? 'POST' : 'GET';

  if (isAndroid) {
    const response = await CapacitorHttp.request({ url, method, headers, data: body, responseType: binary ? 'blob' : 'json' });
    if (response.status >= 300) throw explain(response.status);
    if (!binary) return response.data as T;
    const bytes = Uint8Array.from(atob(response.data as string), (c) => c.charCodeAt(0));
    return new Blob([bytes], { type: 'audio/mpeg' }) as T;
  }
  const response = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (!response.ok) throw explain(response.status);
  return (binary ? await response.blob() : await response.json()) as T;
}

async function upload(track: Track, token: string): Promise<string> {
  const extension = track.file instanceof File ? track.file.name.split('.').pop() : 'mp3';
  const name = `${track.id.replace(/-\d+$/, '').replace(/\.[^.]+$/, '')}.${extension}`;
  if (isAndroid) {
    if (track.uri) return (await Music.uploadAudio({ token, name, uri: track.uri })).url;
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(track.file as Blob);
    });
    return (await Music.uploadAudio({ token, name, data })).url;
  }
  const form = new FormData();
  form.append('content', track.file as Blob, name);
  const response = await fetch(`${API}/files`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
  if (!response.ok) throw explain(response.status);
  return ((await response.json()) as { urls: { get: string } }).urls.get;
}

interface Prediction {
  status: 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled';
  output?: Record<string, string | null> | null;
  error?: string | null;
  urls: { get: string };
}

export const loadStems = (trackId: string) => db.stems.get(trackId);

/** Separa la canción en 4 pistas y las guarda para usarlas sin internet. */
export async function separate(track: Track, progress: Progress): Promise<void> {
  const token = getToken();
  if (!token) throw new Error('Guarda tu API Key en el icono de ajustes.');

  progress(5, 'Subiendo la canción…');
  const audio = await upload(track, token);

  progress(20, 'Separando pistas…');
  let prediction = await request<Prediction>(`${API}/predictions`, token, {
    version: VERSION,
    input: { audio, model_name: 'htdemucs', output_format: 'mp3', mp3_bitrate: 256 },
  });

  const started = Date.now();
  while (prediction.status === 'starting' || prediction.status === 'processing') {
    if (Date.now() - started > TIMEOUT) throw new Error('El servidor tardó demasiado. Inténtalo más tarde.');
    await new Promise((resolve) => setTimeout(resolve, 2000));
    // El servidor no informa porcentaje: la barra avanza según el tiempo
    const waited = (Date.now() - started) / 1000;
    progress(20 + Math.round(55 * (1 - Math.exp(-waited / 40))), prediction.status === 'starting' ? 'Encendiendo el servidor…' : 'Separando pistas…');
    prediction = await request<Prediction>(prediction.urls.get, token);
  }
  if (prediction.status !== 'succeeded' || !prediction.output) {
    throw new Error(prediction.error || 'No se pudo separar la canción.');
  }

  const files = {} as StemFiles;
  for (const [i, stem] of STEMS.entries()) {
    progress(75 + i * 6, `Descargando pista ${i + 1} de 4…`);
    const url = prediction.output[stem];
    if (!url) throw new Error('El servidor no devolvió las 4 pistas.');
    files[stem] = await request<Blob>(url, token, undefined, true);
  }
  await db.stems.put({ trackId: track.id, ...files });
  // Pide a Android que no borre estos datos si falta espacio
  void navigator.storage?.persist?.();
  progress(100, 'Listo');
}
