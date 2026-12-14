import { useMemo, useState } from 'react';
import { REPO_URL } from '../lib/data.ts';
import { fmtEntero } from '../lib/format.ts';
import type { DirectorioData, FscData } from '../lib/types.ts';
import { grupoFsc } from './Certificaciones.tsx';

export interface FiltroDirectorio {
  region: string;
  rango: number | null;
  busqueda: string;
}

interface Props extends FiltroDirectorio {
  data: DirectorioData;
  fsc?: FscData | null;
  onCambio: (v: Partial<FiltroDirectorio>) => void;
  /** Abre la ficha de una empresa (razón social sin planta). */
  onAbrir?: (empresa: string) => void;
}

const PAGINA = 24;
const DIRECTORIO_INFOR = 'https://wef.infor.cl/index.php/publicaciones/boletines-estadisticos/directorio-industria-forestal';

/** "1.001 - 3.000" → "1.001 a 3.000 m³"; "Menor a 1.000" → "Menos de 1.000 m³". */
export function etiquetaRango(rango: string): string {
  return `${rango.replace(/^Menor a/i, 'Menos de').replace(/^Mayor a/i, 'Más de').replace(' - ', ' a ')} m³`;
}

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Empresas que cumplen el filtro (se usa también para la descarga). */
export function filtrarEmpresas(data: DirectorioData, f: FiltroDirectorio) {
  const q = normalizar(f.busqueda.trim());
  return data.empresas.filter(
    ([nombre, region, provincia, ciudad, rango]) =>
      (f.region === 'todas' || region === f.region) &&
      (f.rango === null || rango === f.rango) &&
      (q === '' || normalizar(`${nombre} ${ciudad} ${provincia}`).includes(q)),
  );
}

export function Directorio({ data, fsc, region, rango, busqueda, onCambio, onAbrir }: Props) {
  const fscPorEmpresa = useMemo(() => new Map((fsc?.empresas ?? []).map((e) => [e[0], grupoFsc(e)])), [fsc]);
  const sello = (nombre: string) => fscPorEmpresa.get(nombre.replace(/\s*\(.*\)\s*$/, '').trim());
  const [visibles, setVisibles] = useState(PAGINA);
  const nombreRegion = (codigo: string) => data.regiones.find((r) => r.codigo === codigo)?.nombre ?? codigo;

  // Tablas de la pila: total y sociedades por rango, según la región elegida.
  const pila = useMemo(
    () =>
      data.rangos.map((nombre, i) => {
        const filas = data.resumen.filter(([reg, r]) => r === i && (region === 'todas' || reg === region));
        return {
          i,
          nombre,
          total: filas.reduce((s, f) => s + f[2], 0),
          sociedades: filas.reduce((s, f) => s + f[3], 0),
        };
      }),
    [data, region],
  );
  const total = pila.reduce((s, p) => s + p.total, 0);
  const sociedades = pila.reduce((s, p) => s + p.sociedades, 0);
  const maxRango = Math.max(1, ...pila.map((p) => p.total));

  const empresas = filtrarEmpresas(data, { region, rango, busqueda });
  const cambiar = (v: Partial<FiltroDirectorio>) => {
    setVisibles(PAGINA);
    onCambio(v);
  };

  const ambito = region === 'todas' ? 'en Chile' : `en ${nombreRegion(region)}`;

  return (
    <section id="directorio" className="seccion seccion--papel" aria-labelledby="directorio-titulo">
      <div className="contenedor">
        <h2 id="directorio-titulo" className="display seccion__titulo">
          Quién aserra
        </h2>
        <p className="seccion__bajada">
          INFOR registra {fmtEntero(total)} aserraderos trabajando {ambito} en {data.anio}. {fmtEntero(sociedades)} pertenecen a sociedades y
          aparecen aquí por nombre. Los otros {fmtEntero(total - sociedades)}, en su mayoría de personas naturales, solo se cuentan.
        </p>

        <div className="directorio__controles">
          <div>
            <label className="etiqueta" htmlFor="dir-region">
              Región
            </label>
            <div className="selector">
              <select id="dir-region" value={region} onChange={(e) => cambiar({ region: e.target.value })}>
                <option value="todas">Todas las regiones</option>
                {data.regiones.map((r) => (
                  <option key={r.codigo} value={r.codigo}>
                    {r.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="etiqueta" htmlFor="dir-busqueda">
              Buscar por nombre o ciudad
            </label>
            <input
              id="dir-busqueda"
              className="campo"
              type="search"
              value={busqueda}
              placeholder="Por ejemplo, Maderas o Los Ángeles"
              onChange={(e) => cambiar({ busqueda: e.target.value })}
            />
          </div>
        </div>

        <div className="directorio__cuerpo">
          <div className="pila">
            <p className="etiqueta">Producción anual de cada aserradero, en m³. Toca una tabla para filtrar.</p>
            <ol className="pila__lista">
              {[...pila].reverse().map((p) => {
                const activa = rango === p.i;
                const ancho = p.total === 0 ? 0 : Math.max(3, (p.total / maxRango) * 100);
                return (
                  <li key={p.nombre}>
                    <button
                      type="button"
                      className="pila__tabla"
                      aria-pressed={activa}
                      disabled={p.total === 0}
                      onClick={() => cambiar({ rango: activa ? null : p.i })}
                    >
                      <span className="pila__rango">{etiquetaRango(p.nombre).replace(' m³', '')}</span>
                      <span className="pila__madera" aria-hidden="true">
                        <span className="pila__barra" style={{ width: `${ancho}%` }}>
                          <span className="pila__sociedades" style={{ width: p.total ? `${(p.sociedades / p.total) * 100}%` : 0 }} />
                        </span>
                      </span>
                      <span className="pila__cifra">
                        {p.total === 0 ? 'Ninguno' : `${fmtEntero(p.sociedades)} de ${fmtEntero(p.total)}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <ul className="leyenda pila__leyenda">
              <li>
                <i className="pila__muestra pila__muestra--sociedad" /> Sociedades
              </li>
              <li>
                <i className="pila__muestra" /> Personas naturales y otros
              </li>
            </ul>
          </div>

          <div className="empresas">
            <div className="empresas__cabecera">
              <p className="etiqueta" aria-live="polite">
                {empresas.length === 0
                  ? 'Ninguna sociedad coincide con el filtro'
                  : `${fmtEntero(empresas.length)} ${empresas.length === 1 ? 'sociedad' : 'sociedades'}${rango !== null ? `, ${etiquetaRango(data.rangos[rango]!).toLowerCase()}` : ''}`}
              </p>
              {(rango !== null || busqueda || region !== 'todas') && (
                <button type="button" className="empresas__limpiar" onClick={() => cambiar({ region: 'todas', rango: null, busqueda: '' })}>
                  Quitar filtros
                </button>
              )}
            </div>
            <ul className="empresas__lista">
              {empresas.slice(0, visibles).map(([nombre, reg, , ciudad, r, especies]) => (
                <li key={`${nombre}|${reg}|${ciudad}|${r}`} className="empresa">
                  <div>
                    <p className="empresa__nombre">
                      {onAbrir ? (
                        <button type="button" className="empresa__abrir" onClick={() => onAbrir(nombre.replace(/\s*\([^)]*\)\s*$/, '').trim())}>
                          {nombre}
                        </button>
                      ) : (
                        nombre
                      )}
                      {sello(nombre) === 'vigente' && (
                        <a className="empresa__fsc" href="#certificaciones" title="Certificado FSC vigente a su nombre">
                          FSC
                        </a>
                      )}
                    </p>
                    <p className="empresa__lugar">{[ciudad, nombreRegion(reg)].filter(Boolean).join(', ')}</p>
                  </div>
                  <div className="empresa__datos">
                    <span className="empresa__escala" aria-hidden="true">
                      {data.rangos.map((_, i) => (
                        <i key={i} className={i <= r ? 'lleno' : undefined} />
                      ))}
                    </span>
                    <span className="empresa__rango">{etiquetaRango(data.rangos[r] ?? '')}</span>
                    <span className="empresa__especies">{especies}</span>
                  </div>
                </li>
              ))}
            </ul>
            {empresas.length > visibles && (
              <button type="button" className="boton boton--contorno empresas__mas" onClick={() => setVisibles((v) => v + PAGINA)}>
                Mostrar {fmtEntero(Math.min(PAGINA, empresas.length - visibles))} más
              </button>
            )}
          </div>
        </div>

        <p className="nota directorio__nota">
          Fuente:{' '}
          <a href={DIRECTORIO_INFOR} target="_blank" rel="noreferrer">
            INFOR, Directorio de la Industria Forestal Primaria {data.anio}
          </a>
          . El rango de producción es el que publica INFOR para cada establecimiento. Aquí no se muestran personas naturales ni datos de contacto;
          puedes consultarlos en el directorio original. ¿Tu aserradero tiene un dato incorrecto?{' '}
          <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
            Avísanos en GitHub
          </a>
          .
        </p>
      </div>
    </section>
  );
}
