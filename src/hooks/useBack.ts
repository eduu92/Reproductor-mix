import { useEffect, useRef } from 'react';

/** El botón "atrás" de Android cierra el panel en vez de salir de la app. */
export function useBack(close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const id = Math.random();
    history.pushState({ panel: id }, '');
    const onPop = () => {
      if (history.state?.panel !== id) latest.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}
