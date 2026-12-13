import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { scaleLinear } from 'd3-scale';
import { area, curveMonotoneX, line } from 'd3-shape';
import { fmtPct, fmtPeriodo, fmtPrecio } from '../lib/format.ts';
import { useAncho, useMedia, useSeleccionFija } from '../lib/hooks.ts';
import type { Moneda, PreciosData } from '../lib/types.ts';
import { Segmentado } from './Segmentado.tsx';

interface Props {
  data: PreciosData;
  producto: string;
  especie: string;
  moneda: Moneda;
  onCambio: (v: { producto?: string; especie?: string; moneda?: Moneda }) => void;
}

interface Punto {
  periodo: string;
  t: number;
  v: number;
}

const tiempo = (p: string) => {
  const [a, m] = p.split('-').map(Number) as [number, number];
  return a + (m - 1) / 12;
};

function convertir(data: PreciosData, serie: [string, number][], moneda: Moneda): Punto[] {
  return serie.flatMap(([periodo, clp]) => {
    if (moneda === 'clp') return [{ periodo, t: tiempo(periodo), v: clp }];
    const tasa = data.cambio[periodo]?.[moneda === 'usd' ? 0 : 1];
    return tasa ? [{ periodo, t: tiempo(periodo), v: clp / tasa }] : [];
  });
}

const UNIDAD: Record<Moneda, string> = { clp: 'Pesos por m³', usd: 'Dólares por m³', uf: 'UF por m³' };

export function Precios({ data, producto, especie, moneda, onCambio }: Props) {
  const angosto = useMedia('(max-width: 900px)');
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const fija = useSeleccionFija<HTMLDivElement>(hover !== null, () => setHover(null));

  const clave = `${producto}|${especie}`;
  const base = data.series[clave] ?? [];
  const puntos = useMemo(() => convertir(data, base, moneda), [data, base, moneda]);

  const variaciones = useMemo(() => {
    const out = {} as Record<Moneda, { pct: number; desde: string } | null>;
    for (const m of ['clp', 'usd', 'uf'] as Moneda[]) {
      const p = convertir(data, base, m);
      const a = p[0], b = p.at(-1);
      out[m] = a && b ? { pct: b.v / a.v - 1, desde: a.periodo.slice(0, 4) } : null;
    }
    return out;
  }, [data, base]);

  // Mayor alza en doce meses, para anotarla en el gráfico.
  const alza = useMemo(() => {
    const porPeriodo = new Map(puntos.map((p) => [p.periodo, p]));
    let mejor: { a: Punto; b: Punto; pct: number } | null = null;
    for (const a of puntos) {
      const [y, m] = a.periodo.split('-');
      const b = porPeriodo.get(`${Number(y) + 1}-${m}`);
      if (!b) continue;
      const pct = b.v / a.v - 1;
      if (!mejor || pct > mejor.pct) mejor = { a, b, pct };
    }
    return mejor;
  }, [puntos]);

  const margen = { top: 24, right: 16, bottom: 36, left: angosto ? 0 : 84 };
  const W = Math.max(280, ancho), H = angosto ? 280 : 420;
  const iw = W - margen.left - margen.right, ih = H - margen.top - margen.bottom;
  const t0 = puntos[0]?.t ?? 2000, t1 = puntos.at(-1)?.t ?? 2026;
  const x = scaleLinear().domain([t0, t1]).range([0, iw]);
  const vmax = Math.max(1, ...puntos.map((p) => p.v));
  const y = scaleLinear().domain([0, vmax * 1.08]).range([ih, 0]).nice(4);
  // Se corta la línea donde faltan más de 14 meses de datos.
  const conHuecos = puntos.flatMap((p, i) => (i > 0 && p.t - puntos[i - 1]!.t > 14 / 12 ? [null, p] : [p]));
  const linea = line<Punto | null>().defined((p) => p !== null).x((p) => x(p!.t)).y((p) => y(p!.v)).curve(curveMonotoneX)(conHuecos) ?? '';
  const relleno = area<Punto | null>().defined((p) => p !== null).x((p) => x(p!.t)).y0(ih).y1((p) => y(p!.v)).curve(curveMonotoneX)(conHuecos) ?? '';
  const ticksX = x.ticks(angosto ? 4 : 8).filter((t) => Number.isInteger(t));
  const ticksY = y.ticks(4);
  const ultimo = puntos.at(-1);
  const sel = hover !== null ? puntos[hover] : undefined;

  function mover(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const t = x.invert(e.clientX - r.left);
    let mejor = 0;
    puntos.forEach((p, i) => {
      if (Math.abs(p.t - t) < Math.abs(puntos[mejor]!.t - t)) mejor = i;
    });
    setHover(mejor);
  }

  const especiesDisponibles = data.especies.map((e) => ({ ...e, ok: Boolean(data.series[`${producto}|${e.id}`]) }));

  return (
    <section id="precios" className="seccion seccion--papel" aria-labelledby="precios-titulo">
      <div className="contenedor">
        <h2 id="precios-titulo" className="display seccion__titulo">
          Cuánto vale la madera
        </h2>
        <p className="seccion__bajada">
          Precios de trozos y madera aserrada informados por INFOR desde 1990. Cambia la moneda para ver cuánto han subido de verdad.
        </p>

        <div className="precios__controles">
          <div>
            <label className="etiqueta" htmlFor="producto">
              Producto
            </label>
            <div className="selector">
              <select
                id="producto"
                value={producto}
                onChange={(e) => {
                  const p = e.target.value;
                  const ok = data.series[`${p}|${especie}`] ? especie : (data.especies.find((s) => data.series[`${p}|${s.id}`])?.id ?? especie);
                  onCambio({ producto: p, especie: ok });
                }}
              >
                {data.productos.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <span className="etiqueta" id="especie-etiqueta">
              Especie
            </span>
            <div className="chips" role="group" aria-labelledby="especie-etiqueta">
              {especiesDisponibles.map((e) => (
                <button key={e.id} type="button" className="chip" aria-pressed={e.id === especie} disabled={!e.ok} onClick={() => onCambio({ especie: e.id })}>
                  {e.nombre}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="etiqueta">Moneda</span>
            <Segmentado
              etiqueta="Moneda"
              valor={moneda}
              onCambio={(m) => onCambio({ moneda: m })}
              opciones={(
                [
                  ['clp', 'Pesos'],
                  ['usd', 'Dólares'],
                  ['uf', 'UF'],
                ] as const
              ).map(([v, n]) => ({
                valor: v,
                nombre: n,
                detalle: variaciones[v] ? `${fmtPct(variaciones[v]!.pct)} desde ${variaciones[v]!.desde}` : 'Sin datos',
              }))}
            />
          </div>
        </div>

        <div className="precios__grafico grafico" ref={ref}>
          <div ref={fija.ref}>
          <p className="etiqueta" style={{ marginBottom: 12 }}>
            {UNIDAD[moneda]}, promedio nacional
          </p>
          {ancho > 0 && puntos.length > 1 && (
            <svg width={W} height={H} role="img" aria-label={`Precio de ${producto.toLowerCase()} de ${data.especies.find((e) => e.id === especie)?.nombre}, entre ${puntos[0]!.periodo.slice(0, 4)} y ${ultimo?.periodo.slice(0, 4)}`}>
              <defs>
                <linearGradient id="relleno-precio" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#E3B883" stopOpacity={0.55} />
                  <stop offset="1" stopColor="#E3B883" stopOpacity={0} />
                </linearGradient>
              </defs>
              <g transform={`translate(${margen.left},${margen.top})`}>
                {ticksY.map((t) => (
                  <g key={t} transform={`translate(0,${y(t)})`}>
                    <line className="grafico__grilla" x2={iw} />
                    <text x={angosto ? 0 : -14} dy={angosto ? -6 : 4} textAnchor={angosto ? 'start' : 'end'}>
                      {fmtPrecio(t, moneda)}
                    </text>
                  </g>
                ))}
                {ticksX.map((t) => (
                  <text key={t} x={x(t)} y={ih + 24} textAnchor="middle">
                    {t}
                  </text>
                ))}
                {alza && !sel && (
                  <g>
                    <rect x={x(alza.a.t)} width={Math.max(2, x(alza.b.t) - x(alza.a.t))} height={ih} fill="#14201C" opacity={0.05} />
                  </g>
                )}
                <motion.path d={relleno} fill="url(#relleno-precio)" initial={false} animate={{ d: relleno }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
                <motion.path
                  d={linea}
                  fill="none"
                  stroke="var(--duramen)"
                  strokeWidth={angosto ? 2.5 : 3}
                  strokeLinecap="round"
                  initial={false}
                  animate={{ d: linea }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                />
                {ultimo && !sel && <circle cx={x(ultimo.t)} cy={y(ultimo.v)} r={4} fill="var(--duramen)" />}
                {sel && (
                  <g>
                    <line x1={x(sel.t)} x2={x(sel.t)} y2={ih} stroke="var(--tinta)" />
                    <circle cx={x(sel.t)} cy={y(sel.v)} r={6} fill="var(--tiza)" stroke="var(--papel)" strokeWidth={3} />
                  </g>
                )}
                <rect
                  width={iw}
                  height={ih}
                  fill="transparent"
                  style={{ touchAction: 'pan-y' }}
                  onPointerMove={mover}
                  onPointerDown={mover}
                  onPointerLeave={fija.alSalir}
                />
              </g>
            </svg>
          )}
          {sel && (
            <div
              className="tooltip"
              role="status"
              style={{
                left: Math.min(Math.max(margen.left + x(sel.t) - 100, 0), W - 210),
                top: angosto ? 0 : Math.max(0, margen.top + y(sel.v) - 110),
              }}
            >
              <span>{fmtPeriodo(sel.periodo)}</span>
              <strong>{fmtPrecio(sel.v, moneda)} por m³</strong>
            </div>
          )}
          {!sel && ultimo && !angosto && (
            <p className="nota" style={{ position: 'absolute', right: margen.right, top: 0, textAlign: 'right', color: 'var(--duramen)', fontWeight: 600 }}>
              {fmtPrecio(ultimo.v, moneda)} en {fmtPeriodo(ultimo.periodo).toLowerCase()}
            </p>
          )}
          </div>
        </div>

        {alza && (
          <p className="detalle__texto" style={{ marginTop: 20 }}>
            La mayor alza en doce meses fue entre {fmtPeriodo(alza.a.periodo).toLowerCase()} y {fmtPeriodo(alza.b.periodo).toLowerCase()}: {fmtPct(alza.pct)} en{' '}
            {moneda === 'clp' ? 'pesos' : moneda === 'usd' ? 'dólares' : 'UF'}. El tramo aparece sombreado en el gráfico.
          </p>
        )}
        <p className="nota" style={{ marginTop: 16, maxWidth: '60em' }}>
          Promedio de los precios informados por INFOR para el producto y la especie elegidos, puestos en planta. En dólares y UF se convierte con el valor
          promedio del mes según mindicador.cl. Pasa el cursor o toca el gráfico para ver cada periodo; puedes deslizar el dedo hacia los lados para recorrerlo.
        </p>
      </div>
    </section>
  );
}
