import { useCallback, useEffect, useRef, useState } from 'react';
import { useData } from './lib/data.ts';
import type { DirectorioData, ExportacionesData, FscData, Medida, Moneda, PreciosData, ProduccionData, Seccion } from './lib/types.ts';
import { Portada } from './components/Portada.tsx';
import { Produccion } from './components/Produccion.tsx';
import { Precios } from './components/Precios.tsx';
import { Exportaciones } from './components/Exportaciones.tsx';
import { Descarga } from './components/Descarga.tsx';
import { Directorio, type FiltroDirectorio } from './components/Directorio.tsx';
import { Certificaciones, type FiltroFsc } from './components/Certificaciones.tsx';
import { FichaEmpresa, nombreBase, slugEmpresa } from './components/FichaEmpresa.tsx';

const PREFIJO_FICHA = '#empresa/';

function Cargando({ error }: { error: string | null }) {
  return <div className="cargando">{error ? `No se pudieron cargar los datos: ${error}` : 'Cargando datos…'}</div>;
}

export default function App() {
  const prod = useData<ProduccionData>('produccion.json');
  const precios = useData<PreciosData>('precios.json');
  const exp = useData<ExportacionesData>('exportaciones.json');
  const dir = useData<DirectorioData>('directorio.json');
  const fsc = useData<FscData>('fsc.json');

  const [seccion, setSeccion] = useState<Seccion>('produccion');
  const [vProd, setVProd] = useState<{ anio: number | null; region: string }>({ anio: null, region: '08' });
  const [vPrecios, setVPrecios] = useState<{ producto: string; especie: string; moneda: Moneda }>({
    producto: 'Trozos para aserrar',
    especie: 'pino',
    moneda: 'clp',
  });
  const [vExp, setVExp] = useState<{ medida: Medida; anio: number | null }>({ medida: 'volumen', anio: null });

  const [vDir, setVDir] = useState<FiltroDirectorio>({ region: 'todas', rango: null, busqueda: '' });

  const [vFsc, setVFsc] = useState<FiltroFsc>('todas');

  // Ficha de empresa abierta, sincronizada con la dirección (#empresa/nombre) para poder compartirla.
  const [ficha, setFicha] = useState<string | null>(null);
  useEffect(() => {
    if (!dir.data) return;
    const empresas = [...new Set(dir.data.empresas.map((e) => nombreBase(e[0])))];
    const leer = () => {
      const h = decodeURIComponent(window.location.hash);
      if (!h.startsWith(PREFIJO_FICHA)) fichaEnHistorial.current = false;
      setFicha(h.startsWith(PREFIJO_FICHA) ? (empresas.find((e) => slugEmpresa(e) === h.slice(PREFIJO_FICHA.length)) ?? null) : null);
    };
    leer();
    window.addEventListener('hashchange', leer);
    return () => window.removeEventListener('hashchange', leer);
  }, [dir.data]);
  const fichaEnHistorial = useRef(false);
  const abrirFicha = useCallback((empresa: string) => {
    if (fichaEnHistorial.current) window.history.replaceState(null, '', PREFIJO_FICHA + slugEmpresa(empresa));
    else window.history.pushState(null, '', PREFIJO_FICHA + slugEmpresa(empresa));
    fichaEnHistorial.current = true;
    setFicha(empresa);
  }, []);
  const cerrarFicha = useCallback(() => {
    setFicha(null);
    if (!window.location.hash.startsWith(PREFIJO_FICHA)) return;
    // Si la abrimos desde la página, volver atrás deja el historial como estaba; si llegó por un enlace, solo se limpia la dirección.
    if (fichaEnHistorial.current) window.history.back();
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
    fichaEnHistorial.current = false;
  }, []);

  const anioProd = vProd.anio ?? prod.data?.anios.at(-1) ?? 2025;
  const anioExp = vExp.anio ?? exp.data?.anual.at(-1)?.anio ?? 2025;

  // Cada cambio de filtro, venga de su sección o de la tarjeta de descarga, marca esa sección como la vista actual.
  const cambiarProd = (c: { anio?: number; region?: string }) => {
    setSeccion('produccion');
    setVProd((v) => ({ anio: c.anio ?? v.anio ?? anioProd, region: c.region ?? v.region }));
  };
  const cambiarPrecios = (c: Partial<typeof vPrecios>) => {
    setSeccion('precios');
    setVPrecios((v) => ({ ...v, ...c }));
  };
  const cambiarExp = (c: { medida?: Medida; anio?: number }) => {
    setSeccion('exportaciones');
    setVExp((v) => ({ medida: c.medida ?? v.medida, anio: c.anio ?? v.anio }));
  };
  const cambiarDir = (c: Partial<FiltroDirectorio>) => {
    setSeccion('directorio');
    setVDir((v) => ({ ...v, ...c }));
  };
  const cambiarFsc = (f: FiltroFsc) => {
    setSeccion('certificaciones');
    setVFsc(f);
  };

  return (
    <>
      <a className="visualmente-oculto" href="#produccion">
        Saltar al contenido
      </a>
      <Portada />
      <main>
        {prod.data ? (
          <Produccion
            data={prod.data}
            anio={anioProd}
            region={vProd.region}
            onCambio={cambiarProd}
          />
        ) : (
          <Cargando error={prod.error} />
        )}
        {precios.data ? (
          <Precios
            data={precios.data}
            {...vPrecios}
            onCambio={cambiarPrecios}
          />
        ) : (
          <Cargando error={precios.error} />
        )}
        {exp.data ? (
          <Exportaciones
            data={exp.data}
            medida={vExp.medida}
            anio={anioExp}
            onCambio={cambiarExp}
          />
        ) : (
          <Cargando error={exp.error} />
        )}
        {dir.data ? (
          <Directorio
            data={dir.data}
            fsc={fsc.data}
            {...vDir}
            onAbrir={abrirFicha}
            onCambio={cambiarDir}
          />
        ) : (
          <Cargando error={dir.error} />
        )}
        {fsc.data && dir.data ? (
          <Certificaciones
            data={fsc.data}
            dir={dir.data}
            filtro={vFsc}
            onCambio={cambiarFsc}
            onAbrir={abrirFicha}
          />
        ) : (
          <Cargando error={fsc.error ?? dir.error} />
        )}
        <Descarga
          vista={{
            seccion,
            produccion: { anio: anioProd, region: vProd.region },
            precios: vPrecios,
            exportaciones: { anio: anioExp },
            directorio: vDir,
            certificaciones: vFsc,
          }}
          cambios={{
            seccion: setSeccion,
            produccion: cambiarProd,
            precios: cambiarPrecios,
            exportaciones: cambiarExp,
            directorio: cambiarDir,
            certificaciones: cambiarFsc,
          }}
        />
      </main>
      {ficha && dir.data && <FichaEmpresa empresa={ficha} dir={dir.data} fsc={fsc.data} onCerrar={cerrarFicha} />}
    </>
  );
}
