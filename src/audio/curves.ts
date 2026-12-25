import type { TransitionType } from '../types';

const power = (x: number) => Math.sin((Math.min(1, Math.max(0, x)) * Math.PI) / 2);

/**
 * Volumen de cada pista en el punto p (0 a 1) de la mezcla.
 * La usan el motor de audio y el editor: lo que se dibuja es lo que se oye.
 */
export function volumes(type: TransitionType, p: number, beats: number): { out: number; in: number } {
  if (type === 'cut') {
    // La saliente se corta al ritmo durante la primera mitad y luego desaparece
    const on = Math.floor(p * beats) % 2 === 0;
    return { out: p < 0.5 ? (on ? 1 : 0) : 0, in: p < 0.5 ? (on ? 0.35 : 1) : 1 };
  }
  if (type === 'echo') return { out: p < 0.5 ? 1 : 0, in: power(p * 1.5) };
  return { out: power(1 - p), in: power(p) };
}
