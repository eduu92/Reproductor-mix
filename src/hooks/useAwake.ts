import { useEffect } from 'react';

/** Evita que la pantalla se apague mientras el componente está visible. */
export function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let closed = false;
    const request = () => {
      navigator.wakeLock
        ?.request('screen')
        .then((value) => {
          if (closed) void value.release();
          else lock = value;
        })
        .catch(() => undefined);
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, []);
}
