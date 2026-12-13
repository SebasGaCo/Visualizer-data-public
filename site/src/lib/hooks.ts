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

/**
 * En pantallas táctiles el navegador avisa que el puntero "salió" del gráfico
 * apenas se levanta el dedo, así que el dato tocado desaparecía. Con este hook
 * la selección hecha con el dedo queda fija hasta tocar fuera del gráfico; con
 * mouse se sigue limpiando al salir.
 */
export function useSeleccionFija<T extends Element>(activa: boolean, limpiar: () => void) {
  const ref = useRef<T>(null);
  const limpiarRef = useRef(limpiar);
  limpiarRef.current = limpiar;

  useEffect(() => {
    if (!activa) return;
    const fuera = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) limpiarRef.current();
    };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [activa]);

  const alSalir = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') limpiar();
  };

  return { ref, alSalir };
}
