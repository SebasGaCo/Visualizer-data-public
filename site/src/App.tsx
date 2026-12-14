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
import { FichaEmpresa } from './components/FichaEmpresa.tsx';
import { buscarEmpresa, nombreBase, PREFIJO_FICHA, rutaFicha, textoDeRuta, textoLegible } from './lib/empresas.ts';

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
  const [vPrecios, setVPrecios] = useState<{ producto: string; especie: string; moneda: Moneda; anio: number | null }>({
    producto: 'Trozos para aserrar',
    especie: 'pino',
    moneda: 'clp',
    anio: null,
  });
  const [vExp, setVExp] = useState<{ medida: Medida; anio: number | null }>({ medida: 'volumen', anio: null });

  const [vDir, setVDir] = useState<FiltroDirectorio>({ region: 'todas', rango: null, busqueda: '' });

  const [vFsc, setVFsc] = useState<FiltroFsc>('todas');

  // Ficha de empresa abierta, sincronizada con la dirección (/empresa/nombre) para poder compartirla.
  const [ficha, setFicha] = useState<string | null>(null);
  const fichaEnHistorial = useRef(false);
  useEffect(() => {
    if (!dir.data) return;
    const empresas = [...new Set(dir.data.empresas.map((e) => nombreBase(e[0])))];
    const leer = () => {
      const texto = textoDeRuta(window.location.pathname, window.location.hash);
      if (texto === null) {
        fichaEnHistorial.current = false;
        setFicha(null);
        return;
      }
      const { empresa } = buscarEmpresa(texto, empresas);
      if (empresa) {
        // Deja la dirección en su forma canónica (también convierte los enlaces antiguos con #).
        if (window.location.pathname + window.location.hash !== rutaFicha(empresa)) window.history.replaceState(null, '', rutaFicha(empresa));
        setFicha(empresa);
        return;
      }
      // Ninguna o varias coincidencias: se muestra el directorio con esa búsqueda.
      window.history.replaceState(null, '', '/');
      fichaEnHistorial.current = false;
      setFicha(null);
      setVDir({ region: 'todas', rango: null, busqueda: textoLegible(texto) });
      setSeccion('directorio');
      requestAnimationFrame(() => document.getElementById('directorio')?.scrollIntoView());
    };
    leer();
    window.addEventListener('popstate', leer);
    window.addEventListener('hashchange', leer);
    return () => {
      window.removeEventListener('popstate', leer);
      window.removeEventListener('hashchange', leer);
    };
  }, [dir.data]);
  const abrirFicha = useCallback((empresa: string) => {
    if (fichaEnHistorial.current) window.history.replaceState(null, '', rutaFicha(empresa));
    else window.history.pushState(null, '', rutaFicha(empresa));
    fichaEnHistorial.current = true;
    setFicha(empresa);
  }, []);
  const cerrarFicha = useCallback(() => {
    setFicha(null);
    if (!window.location.pathname.startsWith(PREFIJO_FICHA)) return;
    // Si la abrimos desde la página, volver atrás deja el historial como estaba; si llegó por un enlace, se pasa a la portada.
    if (fichaEnHistorial.current) window.history.back();
    else window.history.replaceState(null, '', '/' + window.location.search);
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
