import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MAPA, MAPA_ALTO, MAPA_ANCHO, contorno, radiata } from '../lib/geo.ts';
import { fmtEntero, fmtMillones } from '../lib/format.ts';
import type { AnioRegion, ProduccionData, RegionData } from '../lib/types.ts';
import { Numero } from './Numero.tsx';

interface Props {
  data: ProduccionData;
  anio: number;
  region: string;
  onCambio: (v: { anio?: number; region?: string }) => void;
}

const R_MAX = 64;

export function Produccion({ data, anio, region, onCambio }: Props) {
  const max = useMemo(() => Math.max(...data.regiones.flatMap((r) => r.serie.map((s) => s.produccion))), [data]);
  const nacional = data.nacional.find((n) => n.anio === anio);
  const radio = (v: number) => R_MAX * Math.sqrt(v / max);
  const enAnio = (r: RegionData) => r.serie.find((s) => s.anio === anio);
  const seleccion = data.regiones.find((r) => r.codigo === region) ?? data.regiones[0]!;

  const recorridoRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<SVGSVGElement>(null);
  const filasRef = useRef(new Map<string, HTMLElement>());
  const [guias, setGuias] = useState<{ codigo: string; d: string }[]>([]);

  // Dibuja las guías entre cada tocón y su fila. Se recalcula al cambiar el
  // tamaño de la ventana, el año (cambia el radio) o la región (cambia la altura de las filas).
  useLayoutEffect(() => {
    const cont = recorridoRef.current, mapa = mapaRef.current;
    if (!cont || !mapa) return;
    const calcular = () => {
      const c = cont.getBoundingClientRect(), m = mapa.getBoundingClientRect();
      const k = m.width / MAPA_ANCHO;
      setGuias(
        MAPA.regiones.flatMap((g) => {
          const fila = filasRef.current.get(g.codigo);
          const reg = data.regiones.find((r) => r.codigo === g.codigo);
          const v = reg ? enAnio(reg)?.produccion : undefined;
          if (!fila || v === undefined) return [];
          const f = fila.getBoundingClientRect();
          const ax = m.left - c.left + (g.cx + radio(v) + 8) * k, ay = m.top - c.top + g.cy * k;
          const bx = f.left - c.left - 8, by = f.top - c.top + Math.min(52, f.height / 2);
          const mx = (ax + bx) / 2;
          return [{ codigo: g.codigo, d: `M${ax},${ay} C${mx},${ay} ${mx},${by} ${bx},${by}` }];
        }),
      );
    };
    calcular();
    const ro = new ResizeObserver(calcular);
    ro.observe(cont);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anio, region, data]);

  return (
    <section id="produccion" className="seccion seccion--neblina" aria-labelledby="produccion-titulo">
      <div className="contenedor">
        <h2 id="produccion-titulo" className="display seccion__titulo">
          Dónde se asierra
        </h2>
        <p className="seccion__bajada">
          Seis regiones, de Maule a Los Lagos, concentran casi toda la madera aserrada del país. Cada tocón crece con la producción
          de su región. Elige un año y una región para ver cuánto producen y cuántos aserraderos siguen activos.
        </p>

        <Anios anios={data.anios} anio={anio} onCambio={(a) => onCambio({ anio: a })} />

        <div className="recorrido" ref={recorridoRef}>
          <svg className="recorrido__guias" aria-hidden="true">
            {guias.map((g) => (
              <path key={g.codigo} d={g.d} className={g.codigo === region ? 'activa' : undefined} />
            ))}
          </svg>

          <div className="mapa">
            {MAPA.latitudes.map((l) => (
              <span key={l.lat} className="mapa__latitud" style={{ top: `${(l.y / MAPA_ALTO) * 100}%` }} aria-hidden="true">
                {l.lat}°S
              </span>
            ))}
            <svg ref={mapaRef} viewBox={`0 0 ${MAPA_ANCHO} ${MAPA_ALTO}`} role="img" aria-label="Mapa de las regiones forestales con la producción de cada una">
              {MAPA.regiones.map((g) => (
                <path
                  key={g.codigo}
                  d={g.path}
                  className={`mapa__region${g.codigo === region ? ' activa' : ''}`}
                  onClick={() => onCambio({ region: g.codigo })}
                />
              ))}
              <path d={MAPA.chiloe} className="mapa__region" onClick={() => onCambio({ region: '10' })} />
              {MAPA.regiones
                .filter((g) => g.codigo === region)
                .map((g) => (
                  <path key="contorno" d={g.path} className="mapa__contorno" />
                ))}
              {MAPA.regiones.map((g, i) => {
                const reg = data.regiones.find((r) => r.codigo === g.codigo);
                const v = reg ? enAnio(reg)?.produccion ?? 0 : 0;
                return <Tocon key={g.codigo} x={g.cx} y={g.cy} escala={radio(v) / R_MAX} activo={g.codigo === region} semilla={i} onClick={() => onCambio({ region: g.codigo })} />;
              })}
            </svg>
          </div>

          <div className="regiones">
            <div className="regiones__encabezado etiqueta" aria-hidden="true">
              <span>Región, de norte a sur</span>
              <span>Producción {anio}</span>
              <span>Desde {data.anios[0]}</span>
              <span>Activos del total</span>
            </div>
            {data.regiones.map((r) => {
              const a = enAnio(r);
              const activa = r.codigo === region;
              return (
                <div
                  key={r.codigo}
                  className={`region${activa ? ' activa' : ''}`}
                  ref={(el) => {
                    if (el) filasRef.current.set(r.codigo, el);
                    else filasRef.current.delete(r.codigo);
                  }}
                >
                  <button type="button" className="region__fila" aria-pressed={activa} onClick={() => onCambio({ region: r.codigo })}>
                    <span className="display region__nombre">{r.nombre}</span>
                    <span className="region__produccion">
                      {a ? (
                        <>
                          <Numero className="cifra" valor={a.produccion} formato={(v) => fmtMillones(v)} />
                          <span className="region__unidad">mill. m³</span>
                        </>
                      ) : (
                        <span className="region__unidad">Incluida en Biobío hasta {(r.serie[0]?.anio ?? anio + 1) - 1}</span>
                      )}
                    </span>
                    <span className="region__tendencia">
                      <Tendencia serie={r.serie} anios={data.anios} anio={anio} activa={activa} />
                      {r.serie[0] && r.serie[0].anio > data.anios[0]! && <span className="region__nota-serie">desde {r.serie[0].anio}</span>}
                    </span>
                    <span className="region__activos">
                      {a ? `${fmtEntero(a.trabajando)} de ${fmtEntero(a.trabajando + a.paralizados)}` : '—'}
                      <span className="barra-activos">
                        <span style={{ width: a ? `${(a.trabajando / Math.max(1, a.trabajando + a.paralizados)) * 100}%` : 0 }} />
                      </span>
                    </span>
                  </button>
                  {activa && a && nacional && <Detalle region={r} a={a} nacional={nacional} />}
                </div>
              );
            })}
          </div>
        </div>

        {enAnio(seleccion) && nacional ? (
          <div className="detalle detalle--movil">
            <Detalle region={seleccion} a={enAnio(seleccion)!} nacional={nacional} movil anios={data.anios} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Anios({ anios, anio, onCambio }: { anios: number[]; anio: number; onCambio: (a: number) => void }) {
  const listaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const lista = listaRef.current;
    const btn = lista?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (lista && btn && lista.scrollWidth > lista.clientWidth) {
      lista.scrollTo({ left: btn.offsetLeft - lista.clientWidth + btn.offsetWidth + 24, behavior: 'smooth' });
    }
  }, [anio]);
  return (
    <div className="anios">
      <span className="etiqueta" id="anios-etiqueta" style={{ color: 'var(--tinta)', fontSize: 14 }}>
        Año
      </span>
      <div className="anios__lista" ref={listaRef} role="group" aria-labelledby="anios-etiqueta">
        {anios.map((a) => (
          <button key={a} type="button" className="anios__boton" aria-pressed={a === anio} onClick={() => onCambio(a)}>
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}

function Tocon({ x, y, escala, activo, semilla, onClick }: { x: number; y: number; escala: number; activo: boolean; semilla: number; onClick: () => void }) {
  const anillos = 12;
  const fase = semilla * 1.7;
  return (
    <g className="tocon" transform={`translate(${x} ${y})`} onClick={onClick} aria-hidden="true">
      <g className="tocon__escala" style={{ transform: `scale(${Math.max(escala, 0.0001)})` }}>
        <path d={contorno(0, 0, R_MAX + 4, 0, fase, 1.8, 64)} fill="#4a3022" />
        {Array.from({ length: anillos }, (_, k) => {
          const i = anillos - k;
          const R = (R_MAX * i) / anillos, t = i / anillos;
          return (
            <g key={i}>
              <path d={contorno(0, 0, R, i, fase, 1.8, 64)} fill={radiata.tardia(t)} />
              <path d={contorno(0, 0, R - (R_MAX / anillos) * 0.14, i, fase, 1.8, 64)} fill={radiata.temprana(t)} />
            </g>
          );
        })}
        <circle r={3} fill="#8E5E33" />
        {activo && <circle r={R_MAX + 9} className="tocon__seleccion" />}
      </g>
    </g>
  );
}

function Tendencia({ serie, anios, anio, activa }: { serie: AnioRegion[]; anios: number[]; anio: number; activa: boolean }) {
  const W = 150, H = 40;
  const vals = serie.map((s) => s.produccion);
  const max = Math.max(...vals) * 1.05, min = Math.min(...vals) * 0.9;
  const px = (a: number) => 4 + ((a - anios[0]!) / (anios.length - 1)) * (W - 8);
  const py = (v: number) => H - 4 - ((v - min) / Math.max(1, max - min)) * (H - 8);
  const d = serie.map((s, i) => `${i ? 'L' : 'M'}${px(s.anio).toFixed(1)},${py(s.produccion).toFixed(1)}`).join('');
  const sel = serie.find((s) => s.anio === anio);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <path d={d} fill="none" stroke={activa ? 'var(--duramen)' : '#7E8C85'} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {sel && <circle cx={px(sel.anio)} cy={py(sel.produccion)} r={3.5} fill={activa ? 'var(--tiza)' : 'var(--tinta)'} style={{ transition: 'cx .5s, cy .5s' }} />}
    </svg>
  );
}

function Detalle({ region, a, nacional, movil, anios }: { region: RegionData; a: AnioRegion; nacional: AnioRegion; movil?: boolean; anios?: number[] }) {
  const total = a.trabajando + a.paralizados;
  const celdas = [
    ...Array<string>(a.grandes).fill('t-grande'),
    ...Array<string>(a.medianos).fill('t-mediano'),
    ...Array<string>(a.pequenos).fill('t-pequeno'),
    ...Array<string>(a.paralizados).fill('t-paralizado'),
  ];
  const participacion = a.produccion / nacional.produccion;
  const rendimiento = a.trozos ? a.produccion / a.trozos : 0;
  return (
    <div className={movil ? undefined : 'detalle'}>
      {movil && <h3 className="display detalle__nombre">{region.nombre}</h3>}
      <p className="detalle__texto">
        En {a.anio} aportó el {fmtEntero(participacion * 100)}% de la madera aserrada del país.
        {rendimiento > 0 && <> Por cada m³ de trozo que entró a sus aserraderos salieron {rendimiento.toFixed(2).replace('.', ',')} m³ de madera.</>}
      </p>
      {movil && (
        <div className="detalle__cifras">
          <div>
            <Numero className="cifra" valor={a.produccion} formato={(v) => fmtMillones(v)} />
            <span className="nota">mill. m³ aserrados</span>
          </div>
          <div>
            <span className="cifra">
              {fmtEntero(a.trabajando)} de {fmtEntero(total)}
            </span>
            <span className="nota">aserraderos activos</span>
          </div>
        </div>
      )}
      {movil && anios && <BarrasRegion serie={region.serie} anios={anios} anio={a.anio} />}
      <p className="detalle__subtitulo">
        Sus {fmtEntero(total)} aserraderos, uno por cuadro
      </p>
      <div className="cuadricula" role="img" aria-label={`${a.grandes} grandes, ${a.medianos} medianos, ${a.pequenos} pequeños y ${a.paralizados} paralizados`}>
        {celdas.map((c, i) => (
          <span key={i} className={c} />
        ))}
      </div>
      <ul className="leyenda">
        <li>
          <i className="t-grande" /> Grandes {a.grandes}
        </li>
        <li>
          <i className="t-mediano" /> Medianos {a.medianos}
        </li>
        <li>
          <i className="t-pequeno" /> Pequeños {a.pequenos}
        </li>
        <li>
          <i className="t-paralizado" /> Paralizados {a.paralizados}
        </li>
      </ul>
    </div>
  );
}

function BarrasRegion({ serie, anios, anio }: { serie: AnioRegion[]; anios: number[]; anio: number }) {
  const W = 342, H = 80, bw = W / anios.length;
  const max = Math.max(...serie.map((s) => s.produccion)) * 1.04;
  return (
    <div className="detalle__tendencia">
      <p className="detalle__subtitulo">Producción desde {anios[0]}</p>
      <svg viewBox={`0 0 ${W} ${H + 18}`} style={{ width: '100%', marginTop: 12, display: 'block' }} aria-hidden="true">
        {serie.map((s) => {
          const i = s.anio - anios[0]!, h = (s.produccion / max) * H;
          return <rect key={s.anio} x={i * bw + 2} y={H - h} width={bw - 4} height={h} rx={2} fill={s.anio === anio ? 'var(--tiza)' : 'var(--albura)'} />;
        })}
        <text x={0} y={H + 15} fontSize={12} fill="var(--tinta-suave)">
          {anios[0]}
        </text>
        <text x={W} y={H + 15} fontSize={12} fill="var(--tinta-suave)" textAnchor="end">
          {anios.at(-1)}
        </text>
      </svg>
    </div>
  );
}
