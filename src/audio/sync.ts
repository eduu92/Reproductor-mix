const MAX_STRETCH = 0.08;

export interface SyncPlan {
  rate: number;
  synced: boolean;
}

/** Velocidad de la pista entrante para igualar el tempo, admitiendo doble y mitad. */
export function planSync(outBpm: number | null, inBpm: number | null): SyncPlan {
  if (!outBpm || !inBpm) return { rate: 1, synced: false };
  const rates = [1, 2, 0.5].map((factor) => outBpm / (inBpm * factor));
  const rate = rates.reduce((a, b) => (Math.abs(b - 1) < Math.abs(a - 1) ? b : a));
  return Math.abs(rate - 1) > MAX_STRETCH ? { rate: 1, synced: false } : { rate, synced: true };
}

/** Distancia relativa de tempo (0 = iguales, contando x2 y ÷2). */
export function bpmDistance(a: number | null, b: number | null): number {
  if (!a || !b) return 0.5;
  return Math.min(...[1, 2, 0.5].map((factor) => Math.abs(a / (b * factor) - 1)));
}
