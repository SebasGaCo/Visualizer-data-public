import { useEffect, useState } from 'react';

const cache = new Map<string, Promise<unknown>>();

function load<T>(name: string): Promise<T> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}data/${name}`).then((r) => {
      if (!r.ok) throw new Error(`No se pudo cargar ${name} (${r.status})`);
      return r.json();
    });
    cache.set(name, p);
  }
  return p as Promise<T>;
}

/** Carga un archivo de /public/data una sola vez y lo comparte entre componentes. */
export function useData<T>(name: string): { data: T | null; error: string | null } {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    let vivo = true;
    load<T>(name).then(
      (data) => vivo && setState({ data, error: null }),
      (e: unknown) => vivo && setState({ data: null, error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      vivo = false;
    };
  }, [name]);
  return state;
}

export const REPO_URL = 'https://github.com/SebasGaCo/Visualizer-data-public';
export const RAW_URL = 'https://raw.githubusercontent.com/SebasGaCo/Visualizer-data-public/main/data';
