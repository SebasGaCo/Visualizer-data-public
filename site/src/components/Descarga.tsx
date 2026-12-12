import { RAW_URL, REPO_URL, useData } from '../lib/data.ts';
import { type Cell, descargar, toCsv, toJson } from '../lib/download.ts';
import { fmtEntero, fmtFecha } from '../lib/format.ts';
import type { ExportacionesData, MetaData, Moneda, PreciosData, ProduccionData, Seccion } from '../lib/types.ts';

export interface Vista {
  seccion: Seccion;
  produccion: { anio: number; region: string };
  precios: { producto: string; especie: string; moneda: Moneda };
  exportaciones: { anio: number };
}

interface Tabla {
  nombre: string;
  filtros: [string, string][];
  columnas: string[];
  filas: Cell[][];
}

const MONEDA = { clp: 'Pesos', usd: 'Dólares', uf: 'UF' } as const;

function tablaVista(v: Vista, prod: ProduccionData | null, precios: PreciosData | null, exp: ExportacionesData | null): Tabla | null {
  if (v.seccion === 'produccion' && prod) {
    const region = prod.regiones.find((r) => r.codigo === v.produccion.region);
    return {
      nombre: `produccion-${v.produccion.anio}`,
      filtros: [
        ['Sección', 'Producción por región'],
        ['Año', String(v.produccion.anio)],
        ['Región elegida', region?.nombre ?? ''],
        ['Incluye', 'Las seis regiones del mapa'],
      ],
      columnas: ['anio', 'region_codigo', 'region', 'produccion_m3', 'consumo_trozos_m3', 'aserraderos_trabajando', 'aserraderos_paralizados', 'grandes', 'medianos', 'pequenos'],
      filas: prod.regiones.flatMap((r) => {
        const a = r.serie.find((s) => s.anio === v.produccion.anio);
        return a ? [[a.anio, r.codigo, r.nombre, a.produccion, a.trozos, a.trabajando, a.paralizados, a.grandes, a.medianos, a.pequenos]] : [];
      }),
    };
  }
  if (v.seccion === 'precios' && precios) {
    const { producto, especie, moneda } = v.precios;
    const nombreEspecie = precios.especies.find((e) => e.id === especie)?.nombre ?? especie;
    const serie = precios.series[`${producto}|${especie}`] ?? [];
    return {
      nombre: `precios-${producto}-${especie}-${moneda}`.toLowerCase().replace(/\s+/g, '-'),
      filtros: [
        ['Sección', 'Precios'],
        ['Producto', producto],
        ['Especie', nombreEspecie],
        ['Moneda', MONEDA[moneda]],
      ],
      columnas: ['periodo', 'producto', 'especie', 'moneda', 'precio_por_m3'],
      filas: serie.flatMap(([p, clp]) => {
        if (moneda === 'clp') return [[p, producto, nombreEspecie, 'CLP', clp]];
        const tasa = precios.cambio[p]?.[moneda === 'usd' ? 0 : 1];
        return tasa ? [[p, producto, nombreEspecie, moneda.toUpperCase(), Math.round((clp / tasa) * 100) / 100]] : [];
      }),
    };
  }
  if (v.seccion === 'exportaciones' && exp) {
    const anio = v.exportaciones.anio;
    return {
      nombre: `exportaciones-${anio}`,
      filtros: [
        ['Sección', 'Exportaciones'],
        ['Año', String(anio)],
        ['Incluye', 'Los 10 principales destinos'],
      ],
      columnas: ['anio', 'pais_destino', 'volumen_m3', 'valor_fob_usd', 'precio_fob_usd_m3'],
      filas: (exp.destinos[String(anio)] ?? []).map(([pais, vol, fob]) => [anio, pais, vol, fob, vol ? Math.round((fob / vol) * 100) / 100 : null]),
    };
  }
  return null;
}

export function Descarga({ vista }: { vista: Vista }) {
  const { data: meta } = useData<MetaData>('meta.json');
  const { data: prod } = useData<ProduccionData>('produccion.json');
  const { data: precios } = useData<PreciosData>('precios.json');
  const { data: exp } = useData<ExportacionesData>('exportaciones.json');
  const tabla = tablaVista(vista, prod, precios, exp);

  return (
    <section id="datos" className="seccion seccion--oscura" aria-labelledby="datos-titulo">
      <div className="contenedor">
        <h2 id="datos-titulo" className="display seccion__titulo">
          Llévate los datos
        </h2>
        <p className="seccion__bajada">Descarga exactamente lo que estás viendo, con los filtros que elegiste, o los conjuntos completos y normalizados.</p>

        <div className="descarga__cuerpo">
          <div className="vista">
            <h3>Tu vista actual</h3>
            {tabla && (
              <>
                <dl>
                  {tabla.filtros.map(([k, val]) => (
                    <div key={k} style={{ display: 'contents' }}>
                      <dt>{k}</dt>
                      <dd>{val}</dd>
                    </div>
                  ))}
                  <dt>Filas</dt>
                  <dd>{fmtEntero(tabla.filas.length)}</dd>
                </dl>
                <div className="vista__acciones">
                  <button type="button" className="boton boton--primario" onClick={() => descargar(`${tabla.nombre}.csv`, toCsv(tabla.columnas, tabla.filas), 'text/csv;charset=utf-8')}>
                    Descargar CSV
                  </button>
                  <button
                    type="button"
                    className="boton boton--contorno"
                    onClick={() => descargar(`${tabla.nombre}.json`, toJson(tabla.columnas, tabla.filas), 'application/json')}
                  >
                    Descargar JSON
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="conjuntos">
            <div className="conjuntos__cabeza">
              <h3>Conjuntos completos</h3>
              {meta && <span className="nota" style={{ color: 'var(--tinta-clara)' }}>Actualizados el {fmtFecha(meta.actualizado)}</span>}
            </div>
            <ul>
              {meta?.conjuntos.map((c) => (
                <li key={c.id}>
                  <div>
                    <p className="conjuntos__nombre">{c.titulo}</p>
                    <p className="conjuntos__meta">
                      {fmtEntero(c.filas)} filas, de {c.desde.slice(0, 4)} a {c.hasta.slice(0, 4)}
                    </p>
                  </div>
                  <div className="conjuntos__enlaces">
                    <a href={`${RAW_URL}/${c.archivos.csv}`} download aria-label={`${c.titulo} en CSV`}>
                      CSV
                    </a>
                    <a href={`${RAW_URL}/${c.archivos.json}`} download aria-label={`${c.titulo} en JSON`}>
                      JSON
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <footer className="pie">
          <div>
            <span className="marca">Aserrío Chile</span>
            <p>
              Datos del Instituto Forestal (INFOR) y de mindicador.cl, normalizados con código abierto. Este es un proyecto independiente y no es una publicación
              oficial.
            </p>
          </div>
          <nav aria-label="Enlaces del proyecto">
            <a href={`${REPO_URL}#readme`} target="_blank" rel="noreferrer">
              Cómo se procesan los datos
            </a>
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              Ver el código en GitHub
            </a>
          </nav>
        </footer>
      </div>
    </section>
  );
}
