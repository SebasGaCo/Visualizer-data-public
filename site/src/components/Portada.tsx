import { useState } from 'react';
import { REPO_URL, useData } from '../lib/data.ts';
import { fmtEntero, fmtMillones } from '../lib/format.ts';
import type { ExportacionesData, ProduccionData } from '../lib/types.ts';
import { Tronco } from './Tronco.tsx';

const ENLACES = [
  ['#produccion', 'Producción'],
  ['#precios', 'Precios'],
  ['#exportaciones', 'Exportaciones'],
  ['#directorio', 'Directorio'],
  ['#certificaciones', 'Sellos'],
  ['#datos', 'Datos'],
] as const;

export function Portada() {
  const [menu, setMenu] = useState(false);
  const { data: prod } = useData<ProduccionData>('produccion.json');
  const { data: exp } = useData<ExportacionesData>('exportaciones.json');
  const ultimo = prod?.nacional.at(-1);
  const ultimaExp = exp?.anual.at(-1);

  return (
    <header className="portada">
      <div className="contenedor" style={{ position: 'relative' }}>
        <div className="cabecera">
          <a className="marca" href="#inicio">
            Aserrío Chile
          </a>
          <nav id="menu" className={`navegacion${menu ? ' abierta' : ''}`} aria-label="Secciones">
            {ENLACES.map(([href, texto]) => (
              <a key={href} href={href} onClick={() => setMenu(false)}>
                {texto}
              </a>
            ))}
            <a className="boton-github" href={REPO_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
          </nav>
          <button className="menu-boton" type="button" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu((m) => !m)}>
            <span className="visualmente-oculto">{menu ? 'Cerrar menú' : 'Abrir menú'}</span>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path
                d={menu ? 'M5,5 L19,19 M19,5 L5,19' : 'M3,7 H21 M3,12 H21 M3,17 H21'}
                stroke="#F6F8F4"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </button>
        </div>

        <div className="portada__cuerpo" id="inicio">
          <div>
            <h1 className="display portada__titular">El aserrío chileno, anillo por anillo</h1>
            <p className="portada__bajada">
              Producción, precios y exportaciones del aserrío chileno desde 2006, con datos abiertos del Instituto Forestal. Se
              actualiza cada mes.
            </p>
            <div className="portada__acciones">
              <a className="boton boton--primario" href="#produccion">
                Explorar la producción
              </a>
              <a className="boton boton--contorno" href="#datos">
                Descargar datos
              </a>
            </div>
            {ultimo && ultimaExp && (
              <dl className="portada__datos">
                <div className="portada__dato">
                  <dt className="cifra portada__dato-cifra">{fmtMillones(ultimo.produccion)} mill. m³</dt>
                  <dd className="portada__dato-texto" style={{ margin: 0 }}>
                    aserrados en {ultimo.anio}
                  </dd>
                </div>
                <div className="portada__dato">
                  <dt className="cifra portada__dato-cifra">
                    {fmtEntero(ultimo.trabajando)} de {fmtEntero(ultimo.trabajando + ultimo.paralizados)}
                  </dt>
                  <dd className="portada__dato-texto" style={{ margin: 0 }}>
                    aserraderos trabajando
                  </dd>
                </div>
                <div className="portada__dato">
                  <dt className="cifra portada__dato-cifra">USD {fmtEntero(ultimaExp.fob / 1e6)} mill.</dt>
                  <dd className="portada__dato-texto" style={{ margin: 0 }}>
                    exportados en {ultimaExp.anio}
                  </dd>
                </div>
              </dl>
            )}
          </div>
          <div className="portada__tronco">{prod && <Tronco serie={prod.nacional} />}</div>
        </div>
      </div>
    </header>
  );
}
