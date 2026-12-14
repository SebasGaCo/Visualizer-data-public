import { fmtEntero, fmtFecha } from '../lib/format.ts';
import type { DirectorioData, FscData } from '../lib/types.ts';
import { etiquetaRango } from './Directorio.tsx';
import { Segmentado } from './Segmentado.tsx';

export type FiltroFsc = 'todas' | 'vigente' | 'confirmar' | 'sin';

interface Props {
  data: FscData;
  dir: DirectorioData;
  filtro: FiltroFsc;
  onCambio: (f: FiltroFsc) => void;
  onAbrir?: (empresa: string) => void;
}

type Empresa = FscData['empresas'][number];

/** Grupo de cada empresa: vigente con el mismo nombre, por confirmar, o sin certificado FSC ni PEFC vigente. */
export function grupoFsc(e: Empresa): Exclude<FiltroFsc, 'todas'> {
  if (e[1] === 'Vigente' && e[2] === 'exacta') return 'vigente';
  if (e[1] === 'Vigente') return 'confirmar';
  if (e[9]) return 'vigente';
  return 'sin';
}

export function filtrarFsc(data: FscData, filtro: FiltroFsc): Empresa[] {
  return data.empresas.filter((e) => filtro === 'todas' || grupoFsc(e) === filtro);
}

const ESTADO: Record<Exclude<FiltroFsc, 'todas'>, string> = {
  vigente: 'Vigente',
  confirmar: 'Vigente, nombre parecido',
  sin: 'Sin FSC ni PEFC vigente',
};

/** Fecha AAAA-MM-DD leída como día local (evita el corrimiento por zona horaria). */
const fecha = (iso: string) => fmtFecha(`${iso}T12:00:00`);

export function Certificaciones({ data, dir, filtro, onCambio, onAbrir }: Props) {
  const cuenta = (g: Exclude<FiltroFsc, 'todas'>) => data.empresas.filter((e) => grupoFsc(e) === g).length;
  const total = data.empresas.length;
  const vigentes = cuenta('vigente');
  const confirmar = cuenta('confirmar');
  const sin = cuenta('sin');
  const nombreRegion = (c: string) => dir.regiones.find((r) => r.codigo === c)?.nombre ?? c;
  const lista = filtrarFsc(data, filtro);
  const conPefc = data.empresas.filter((e) => e[9]);
  const nombresPefc = conPefc.map((e) => e[0].replace(/ (SpA|S\.A\.)$/, ''));

  return (
    <section id="certificaciones" className="seccion seccion--neblina" aria-labelledby="certificaciones-titulo">
      <div className="contenedor">
        <h2 id="certificaciones-titulo" className="display seccion__titulo">
          Con sello FSC
        </h2>
        <p className="seccion__bajada">
          De las {fmtEntero(total)} empresas que aserran más de 20.000 m³ al año, {fmtEntero(vigentes)} tienen un certificado FSC vigente a su
          nombre y otras {fmtEntero(confirmar)} aparecen con un nombre muy parecido. Revisamos cada una a mano en el buscador oficial de FSC el{' '}
          {fecha(data.fecha)}.{' '}
          {conPefc.length > 0 &&
            `Solo ${nombresPefc.slice(0, -1).join(', ')}${nombresPefc.length > 1 ? ' y ' : ''}${nombresPefc[nombresPefc.length - 1]} tienen además el sello PEFC (CERTFOR).`}
        </p>

        <div className="fsc__cuerpo">
          <div>
            <div className="fsc__tira" role="img" aria-label={`${vigentes} vigentes, ${confirmar} por confirmar y ${sin} sin certificado vigente`}>
              {data.empresas.map((e) => (
                <span key={e[0]} className={`fsc__sello fsc__sello--${grupoFsc(e)}${filtro !== 'todas' && grupoFsc(e) !== filtro ? ' fsc__sello--atenuado' : ''}`} title={`${e[0]}: ${ESTADO[grupoFsc(e)]}`} />
              ))}
            </div>
            <ul className="leyenda fsc__leyenda">
              <li>
                <i className="fsc__sello fsc__sello--vigente" /> Vigente a su nombre
              </li>
              <li>
                <i className="fsc__sello fsc__sello--confirmar" /> Vigente con nombre parecido
              </li>
              <li>
                <i className="fsc__sello fsc__sello--sin" /> Sin FSC ni PEFC vigente
              </li>
            </ul>
            <p className="nota fsc__orden">Una marca por empresa, de la que más produce a la que menos.</p>

            <div className="fsc__filtro">
              <Segmentado<FiltroFsc>
                etiqueta="Estado del certificado"
                valor={filtro}
                onCambio={onCambio}
                opciones={[
                  { valor: 'todas', nombre: 'Todas', detalle: fmtEntero(total) },
                  { valor: 'vigente', nombre: 'Vigente', detalle: fmtEntero(vigentes) },
                  { valor: 'confirmar', nombre: 'Parecido', detalle: fmtEntero(confirmar) },
                  { valor: 'sin', nombre: 'Sin sello', detalle: fmtEntero(sin) },
                ]}
              />
            </div>

            <ul className="fsc__lista">
              {lista.map((e) => {
                const g = grupoFsc(e);
                return (
                  <li key={e[0]} className="fsc__fila">
                    <span className={`fsc__marca fsc__sello--${g}`} aria-hidden="true" />
                    <div>
                      <p className="empresa__nombre">
                        {onAbrir ? (
                          <button type="button" className="empresa__abrir" onClick={() => onAbrir(e[0])}>
                            {e[0]}
                          </button>
                        ) : (
                          e[0]
                        )}
                      </p>
                      <p className="empresa__lugar">
                        {e[6].map(nombreRegion).join(', ')}
                        {e[7] > 1 ? `, ${e[7]} plantas` : ''}
                        {e[8] >= 0 ? `. ${e[7] > 1 ? 'Su mayor planta produce' : 'Produce'} ${etiquetaRango(dir.rangos[e[8]] ?? '').toLowerCase()} al año` : ''}
                      </p>
                      {g === 'confirmar' && <p className="fsc__parecido">En FSC figura como {e[3]}</p>}
                    </div>
                    <div className="fsc__estado">
                      <span className={`fsc__etiqueta fsc__etiqueta--${g}`}>{e[1] === 'Vigente' ? ESTADO[g] : e[9] ? 'Solo PEFC' : e[1] === 'Terminado' ? 'Certificado FSC terminado' : 'No encontrado'}</span>
                      {e[5] && (
                        <a href={e[5]} target="_blank" rel="noreferrer" className="fsc__codigo">
                          {e[4]}
                        </a>
                      )}
                      {e[9] && (
                        <a href={e[10]} target="_blank" rel="noreferrer" className="fsc__pefc" title="Certificado PEFC (CERTFOR) vigente">
                          <span>PEFC</span> {e[9]}
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <aside className="fsc__aparte">
            <h3>Qué certifica</h3>
            <p>
              El certificado de cadena de custodia de FSC acredita que la empresa controla el origen de la madera que compra y puede separar la que
              viene de bosques certificados. Lo emite un organismo independiente y se audita cada año.
            </p>
            <p>
              Tener un certificado vigente no significa que todo lo que vende la empresa sea certificado: eso se indica producto por producto en
              las facturas.
            </p>
            <h3>Y PEFC</h3>
            <p>
              PEFC es el otro gran sistema de certificación forestal. En Chile funciona a través de CERTFOR, creado con apoyo de la industria y
              CORFO. Una empresa puede tener uno, el otro o ambos; entre los aserraderos grandes, PEFC está prácticamente solo en las dos
              forestales mayores.
            </p>
            <h3>Cómo se revisó</h3>
            <p>
              FSC no publica su base de certificados como datos abiertos, así que buscamos cada empresa en{' '}
              <a href="https://search.fsc.org" target="_blank" rel="noreferrer">
                search.fsc.org
              </a>
              . "Parecido" significa que el titular tiene un nombre muy parecido, por ejemplo una SpA donde INFOR registra una S.A., y no
              pudimos confirmar que sea la misma empresa. Los certificados PEFC salen de la lista de certificados vigentes de cadena de custodia en Chile en{' '}
              <a href="https://one.pefc.org" target="_blank" rel="noreferrer">
                one.pefc.org
              </a>
              . Los estados pueden haber cambiado después de la revisión.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
