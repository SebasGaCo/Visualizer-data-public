import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';

/** Ancho actual de un elemento, actualizado con ResizeObserver. */
export function useAncho<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setAncho(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, ancho];
}

export function useMedia(query: string): boolean {
  const [ok, setOk] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const fn = () => setOk(m.matches);
    fn();
    m.addEventListener('change', fn);
    return () => m.removeEventListener('change', fn);
  }, [query]);
  return ok;
}

/** Número que se desliza suavemente hacia su nuevo valor. */
export function useNumeroAnimado(valor: number): number {
  const reducir = useReducedMotion();
  const [actual, setActual] = useState(valor);
  const previo = useRef(valor);
  useEffect(() => {
    if (reducir) {
      previo.current = valor;
      setActual(valor);
      return;
    }
    const ctl = animate(previo.current, valor, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setActual(v),
    });
    previo.current = valor;
    return () => ctl.stop();
  }, [valor, reducir]);
  return actual;
}
