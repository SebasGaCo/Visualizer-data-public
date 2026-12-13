import { useMemo, useRef, useState } from 'react';
import { contorno, radiata } from '../lib/geo.ts';
import { fmtMillones } from '../lib/format.ts';
import { useMedia, useSeleccionFija } from '../lib/hooks.ts';
import { TroncoBase, TroncoSuperficie } from './TroncoVolumen.tsx';

interface Props {
  serie: { anio: number; produccion: number }[];
}

const C = 320;
const MEDULA = 14;
const ANCHO_ANILLOS = 268;

/** Veta: contornos que siguen la forma de los anillos hacia el fondo, cada vez más separados e irregulares. */
const VETA = Array.from({ length: 22 }, (_, i) => ({ k: i, r: 330 * Math.pow(1.13, i + 1), amp: 2.2 + i * 0.7 }));

/**
 * Corte transversal de un tronco: cada anillo es un año y su grosor es la
 * producción nacional de madera aserrada de ese año.
 */
export function Tronco({ serie }: Props) {
  const angosto = useMedia('(max-width: 900px)');
  const svgRef = useRef<SVGSVGElement>(null);
  const [activo, setActivo] = useState<{ i: number; x: number; y: number } | null>(null);
  const fija = useSeleccionFija<HTMLElement>(activo !== null, () => setActivo(null));

  const anillos = useMemo(() => {
    const total = serie.reduce((s, a) => s + a.produccion, 0);
    let r = MEDULA;
    return serie.map((a, i) => {
      const interior = r;
      r += (ANCHO_ANILLOS * a.produccion) / total;
      return { ...a, i, interior, exterior: r };
    });
  }, [serie]);

  const ultimo = anillos.at(-1);
  const minimo = anillos.reduce<(typeof anillos)[number] | undefined>((m, a) => (!m || a.produccion < m.produccion ? a : m), undefined);
  if (!ultimo || !minimo) return null;
  const R = ultimo.exterior;
  const alto = angosto ? 640 : 720;
  const n = anillos.length;

  const punto = (r: number, grados: number) => {
    const t = (grados * Math.PI) / 180;
    return [C + r * Math.cos(t), C + r * Math.sin(t)] as const;
  };
  const [ax, ay] = punto(ultimo.exterior, 58);
  const [bx, by] = punto(minimo.exterior, 128);

  function mover(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const d = Math.hypot(p.x - C, p.y - C);
    const i = anillos.findIndex((a) => d <= a.exterior * 1.02);
    if (i < 0 || d < MEDULA) {
      setActivo(null);
      return;
    }
    setActivo({ i, x: (p.x / 640) * 100, y: (p.y / alto) * 100 });
  }

  const sel = activo ? anillos[activo.i] : undefined;

  // Inclinación leve hacia el cursor (solo con mouse; el CSS la limita a pantallas con puntero fino).
  function inclinar(e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    const b = el.getBoundingClientRect();
    const dx = (e.clientX - b.left) / b.width - 0.5;
    const dy = (e.clientY - b.top) / b.height - 0.5;
    el.style.setProperty('--inclina-y', `${(dx * 7).toFixed(2)}deg`);
    el.style.setProperty('--inclina-x', `${(-dy * 7).toFixed(2)}deg`);
  }

  function enderezar(e: React.PointerEvent<HTMLElement>) {
    e.currentTarget.style.removeProperty('--inclina-x');
    e.currentTarget.style.removeProperty('--inclina-y');
  }

  return (
    <figure ref={fija.ref} className="tronco tronco--entrada" style={{ margin: 0 }} onPointerMove={inclinar} onPointerLeave={enderezar}>
      <svg
        ref={svgRef}
        viewBox={`0 0 640 ${alto}`}
        role="img"
        aria-label={`Corte de un tronco con ${n} anillos, uno por año entre ${anillos[0]?.anio} y ${ultimo.anio}. El grosor de cada anillo es la producción nacional de madera aserrada de ese año.`}
        onPointerMove={mover}
        onPointerDown={mover}
        onPointerLeave={fija.alSalir}
      >
        <g className="tronco__veta" aria-hidden="true">
          <g className="tronco__veta-giro">
            {VETA.map((v) => (
              <path key={v.k} d={contorno(C, C, Math.max(v.r, R + 40 + v.k * 18), v.k + 3, v.k * 0.4, v.amp, 180)} />
            ))}
          </g>
        </g>
        <TroncoBase c={C} r={R} k={n} />
        {[...anillos].reverse().map((a) => {
          const t = a.i / Math.max(1, n - 1);
          // Madera tardía: una línea fina y oscura al final del anillo.
          const tardia = Math.min(3.2, Math.max(1.4, (a.exterior - a.interior) * 0.11));
          return (
            <g key={a.anio} className="tronco__anillo" style={{ ['--i' as string]: a.i }}>
              <path d={contorno(C, C, a.exterior, a.i)} fill={radiata.tardia(t)} />
              <path d={contorno(C, C, a.exterior - tardia, a.i)} fill={radiata.temprana(t)} />
            </g>
          );
        })}
        <g className="tronco__anillo" style={{ ['--i' as string]: 0 }}>
          <circle cx={C} cy={C} r={MEDULA} fill="#C99A5E" />
          <circle cx={C} cy={C} r={4} fill="#7E4A27" />
          <path
            d={`M${C + 7},${C - 4} L${C + R * 0.55},${C - R * 0.33} L${C + R * 0.56},${C - R * 0.315} L${C + 9},${C + 1} Z`}
            fill="#7A4A2A"
            opacity={0.55}
          />
        </g>

        <TroncoSuperficie c={C} r={R} k={ultimo.i} />

        <g className="tronco__aparece">
        <g className="tronco__marca" opacity={sel ? 0.25 : 1}>
          <path d={contorno(C, C, ultimo.exterior, ultimo.i)} fill="none" stroke="var(--tiza)" strokeWidth={3} />
          <path d={contorno(C, C, minimo.exterior, minimo.i)} fill="none" stroke="var(--tiza)" strokeWidth={2} strokeDasharray="5 5" />
          {!angosto && (
            <g className="tronco__guia" stroke="var(--tiza)" strokeWidth={1.5} fill="var(--tiza)">
              <line x1={ax} y1={ay} x2={600} y2={686} />
              <circle cx={ax} cy={ay} r={4} stroke="none" />
              <line x1={bx} y1={by} x2={40} y2={686} strokeDasharray="4 4" />
              <circle cx={bx} cy={by} r={4} stroke="none" />
            </g>
          )}
        </g>
        </g>
        {sel && <path d={contorno(C, C, sel.exterior, sel.i)} fill="none" stroke="var(--tiza)" strokeWidth={3} />}
      </svg>

      <figcaption>
        <p className="tronco__leyenda">Cada anillo es un año, desde {anillos[0]?.anio} en el centro. Su grosor es la producción.</p>
        <p className="tronco__nota" style={{ right: 0, top: 'calc(100% * 690 / 720)', textAlign: 'right' }}>
          <strong>{ultimo.anio}, anillo exterior</strong>
          <span>{fmtMillones(ultimo.produccion)} millones de m³</span>
        </p>
        <p className="tronco__nota" style={{ left: 0, top: 'calc(100% * 690 / 720)' }}>
          <strong>{minimo.anio}, el anillo más delgado</strong>
          <span>{fmtMillones(minimo.produccion)} millones de m³</span>
        </p>
        <p className="tronco__pie">
          Cada anillo es un año desde {anillos[0]?.anio}; su grosor es la producción. El borde rosado es {ultimo.anio} y el punteado, {minimo.anio}, el año más bajo. Toca un anillo para ver su año.
        </p>
      </figcaption>

      {sel && activo && (
        <div className="tronco__info" style={{ left: `${activo.x}%`, top: `${activo.y}%` }} role="status">
          {sel.anio}
          <strong>{fmtMillones(sel.produccion)} mill. m³</strong>
        </div>
      )}
    </figure>
  );
}
