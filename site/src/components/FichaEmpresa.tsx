import { useEffect, useMemo, useRef, useState } from 'react';
import { REPO_URL } from '../lib/data.ts';
import { fmtEntero } from '../lib/format.ts';
import type { DirectorioData, FscData } from '../lib/types.ts';
import { grupoFsc } from './Certificaciones.tsx';
import { etiquetaRango } from './Directorio.tsx';

const DIRECTORIO_INFOR = 'https://wef.infor.cl/index.php/publicaciones/boletines-estadisticos/directorio-industria-forestal';

/** Razón social sin el nombre de la planta. */
export const nombreBase = (razon: string) => razon.replace(/\s*\([^)]*\)\s*$/, '').trim();

/** Nombre de la planta entre paréntesis, si lo hay: "CMPC Maderas SpA (Planta Mulchen)" → "Planta Mulchen". */
const nombrePlanta = (razon: string) => razon.match(/\(([^)]*)\)\s*$/)?.[1] ?? '';

/** Identificador de la empresa para el enlace: "Aserraderos JCE S.A." → "aserraderos-jce-s-a". */
export const slugEmpresa = (nombre: string) =>
  nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const PROCESOS: Record<string, string> = {
  Astillas: 'Madera picada en trozos pequeños, que se vende a plantas de celulosa y de tableros.',
  'Postes y Polines': 'Madera redonda, como postes, polines y varas, para cercos, viñedos y construcción.',
  'Tableros y Chapas': 'Tableros como contrachapado, MDF o de partículas, y chapas de madera.',
  'Pulpa y papel': 'Celulosa y papel.',
};

const rangoTexto = (r: string) => etiquetaRango(r).replace('m³', 'm³ al año');

/** ["A", "B", "C"] → "A, B y C". */
const enumerar = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

interface Props {
  empresa: string;
  dir: DirectorioData;
  fsc: FscData | null;
  onCerrar: () => void;
}

export function FichaEmpresa({ empresa, dir, fsc, onCerrar }: Props) {
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const [copiado, setCopiado] = useState(false);

  const plantas = useMemo(() => dir.empresas.filter((e) => nombreBase(e[0]) === empresa), [dir, empresa]);
  const procesos = dir.procesos[empresa] ?? [];
  const certificado = fsc?.empresas.find((e) => e[0] === empresa);
  const nombreRegion = (codigo: string) => dir.regiones.find((r) => r.codigo === codigo)?.nombre ?? codigo;

  const orden = (codigo: string) => dir.regiones.findIndex((r) => r.codigo === codigo);
  const regiones = [...new Set([...plantas].sort((a, b) => orden(a[1]) - orden(b[1])).map((p) => nombreRegion(p[1])))];
  const especies = [...new Set(plantas.flatMap((p) => p[5].split(/\s*,\s*/)).filter(Boolean))];
  const mayor = Math.max(...plantas.map((p) => p[4]));
  // Aserraderos del país (incluidas personas naturales) en el rango de su mayor planta o más arriba.
  const comoEllaOMas = dir.resumen.filter(([, r]) => r >= mayor).reduce((s, f) => s + f[2], 0);
  const totalPais = dir.resumen.reduce((s, f) => s + f[2], 0);
  const enSuRango = dir.resumen.filter(([, r]) => r === mayor).reduce((s, f) => s + f[2], 0);
  const porIndustria = procesos.reduce<Record<string, typeof procesos>>((acc, p) => ((acc[p[0]] ??= []).push(p), acc), {});

  // Foco, tecla Escape y página fija detrás del panel.
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    cerrarRef.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    document.addEventListener('keydown', tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.style.overflow = overflow;
      previo?.focus?.();
    };
  }, [onCerrar]);

  if (plantas.length === 0) return null;

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para el portapapeles: el enlace sigue en la barra de direcciones.
    }
  }

  return (
    <div className="ficha__capa">
      <div className="ficha__fondo" onClick={onCerrar} aria-hidden="true" />
      <aside className="ficha" role="dialog" aria-modal="true" aria-labelledby="ficha-titulo">
        <header className="ficha__cabeza">
          <p className="etiqueta">Ficha de empresa</p>
          <button ref={cerrarRef} type="button" className="ficha__cerrar" onClick={onCerrar}>
            <span className="visualmente-oculto">Cerrar ficha</span>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M5,5 L19,19 M19,5 L5,19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
            </svg>
          </button>
        </header>

        <div className="ficha__cuerpo">
          <h2 id="ficha-titulo" className="ficha__nombre">
            {empresa}
          </h2>
          <p className="ficha__resumen">
            {plantas.length === 1 ? 'Un aserradero' : `${fmtEntero(plantas.length)} aserraderos`} en {enumerar(regiones)}
            {procesos.length > 0 && `${regiones.length > 1 ? ',' : ''} y ${procesos.length === 1 ? 'otra planta' : `otras ${fmtEntero(procesos.length)} plantas`} de otros procesos`}.
          </p>

          {certificado && (certificado[1] === 'Vigente' || certificado[9]) && (
            <ul className="ficha__sellos">
              {certificado[1] === 'Vigente' && (
                <li>
                  <a href={certificado[5]} target="_blank" rel="noreferrer">
                    <strong>FSC</strong> {grupoFsc(certificado) === 'confirmar' ? `a nombre de ${certificado[3]}` : 'vigente'}
                  </a>
                </li>
              )}
              {certificado[9] && (
                <li>
                  <a href={certificado[10]} target="_blank" rel="noreferrer">
                    <strong>PEFC</strong> vigente
                  </a>
                </li>
              )}
            </ul>
          )}

          <section className="ficha__bloque" aria-labelledby="ficha-tamano">
            <h3 id="ficha-tamano">Tamaño</h3>
            <p className="ficha__cifra">{etiquetaRango(dir.rangos[mayor] ?? '')}</p>
            <p className="ficha__texto">
              {plantas.length > 1 ? 'Producción anual de su mayor aserradero. ' : 'Producción anual. '}
              {mayor === 0
                ? `${fmtEntero(enSuRango)} de los ${fmtEntero(totalPais)} aserraderos del país están en ese mismo rango.`
                : `${fmtEntero(comoEllaOMas)} de los ${fmtEntero(totalPais)} aserraderos del país producen en ese rango o más.`}
            </p>
          </section>

          <section className="ficha__bloque" aria-labelledby="ficha-especies">
            <h3 id="ficha-especies">Especies que aserra</h3>
            <ul className="ficha__chips">
              {especies.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </section>

          <section className="ficha__bloque" aria-labelledby="ficha-plantas">
            <h3 id="ficha-plantas">{plantas.length === 1 ? 'Aserradero' : 'Aserraderos'}</h3>
            <ul className="ficha__plantas">
              {plantas.map(([razon, reg, provincia, ciudad, r, esp]) => (
                <li key={`${razon}|${ciudad}|${r}`}>
                  <p className="ficha__planta">{nombrePlanta(razon) || ciudad || provincia}</p>
                  <p className="ficha__lugar">{[ciudad, provincia !== ciudad ? provincia : '', nombreRegion(reg)].filter(Boolean).join(', ')}</p>
                  <div className="ficha__escala">
                    <span className="empresa__escala" aria-hidden="true">
                      {dir.rangos.map((_, i) => (
                        <i key={i} className={i <= r ? 'lleno' : undefined} />
                      ))}
                    </span>
                    <span>{rangoTexto(dir.rangos[r] ?? '')}</span>
                  </div>
                  {especies.length > 1 && <p className="ficha__lugar">{esp}</p>}
                </li>
              ))}
            </ul>
          </section>

          <section className="ficha__bloque" aria-labelledby="ficha-procesos">
            <h3 id="ficha-procesos">Otros procesos</h3>
            {procesos.length === 0 ? (
              <p className="ficha__texto">INFOR no registra otras plantas de esta empresa además de sus aserraderos.</p>
            ) : (
              Object.entries(porIndustria).map(([industria, filas]) => (
                <div key={industria} className="ficha__proceso">
                  <p className="ficha__planta">{industria}</p>
                  {PROCESOS[industria] && <p className="ficha__texto">{PROCESOS[industria]}</p>}
                  <ul className="ficha__plantas">
                    {filas.map(([, productos, region, ciudad, rango], i) => (
                      <li key={i}>
                        <p className="ficha__lugar">
                          <strong>{productos}</strong>
                          {[ciudad, region].filter(Boolean).length > 0 && ` en ${[ciudad, region].filter(Boolean).join(', ')}`}
                        </p>
                        {rango && <p className="ficha__lugar">{rangoTexto(rango)}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>

          <div className="ficha__acciones">
            <button type="button" className="boton boton--contorno ficha__copiar" onClick={copiarEnlace}>
              {copiado ? 'Enlace copiado' : 'Copiar enlace a esta ficha'}
            </button>
          </div>

          <p className="nota ficha__nota">
            Datos que la empresa informa a INFOR en el{' '}
            <a href={DIRECTORIO_INFOR} target="_blank" rel="noreferrer">
              Directorio de la Industria Forestal Primaria {dir.anio}
            </a>
            {certificado ? ', y certificados revisados en los buscadores de FSC y PEFC' : ''}. Los rangos son los que publica INFOR; no son cifras
            exactas. ¿Algún dato está mal?{' '}
            <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
              Avísanos en GitHub
            </a>
            .
          </p>
        </div>
      </aside>
    </div>
  );
}
