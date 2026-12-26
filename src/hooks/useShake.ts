import { useEffect, useRef } from 'react';

/** Detecta una sacudida fuerte del teléfono. */
export function useShake(enabled: boolean, onShake: () => void) {
  const action = useRef(onShake);
  action.current = onShake;
  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    let hits = 0;
    let firstHit = 0;
    const listen = (event: DeviceMotionEvent) => {
      const a = event.accelerationIncludingGravity;
      if (!a) return;
      const force = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      const now = Date.now();
      // Hacen falta dos golpes seguidos para no saltar canciones al caminar
      if (force < 25 || now - last < 1500) return;
      if (now - firstHit > 700) hits = 0;
      if (!hits) firstHit = now;
      if (++hits >= 2) {
        hits = 0;
        last = now;
        action.current();
      }
    };
    window.addEventListener('devicemotion', listen);
    return () => window.removeEventListener('devicemotion', listen);
  }, [enabled]);
}
