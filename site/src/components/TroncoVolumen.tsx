import { useId, useMemo } from 'react';
import { contorno } from '../lib/geo.ts';

/** Generador pseudoaleatorio con semilla, para que la textura sea siempre la misma. */
function azar(semilla: number) {
  let a = semilla;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const polar = (c: number, r: number, a: number) => [c + r * Math.cos(a), c + r * Math.sin(a)] as const;

interface Props {
  /** Centro del corte en el viewBox. */
  c: number;
  /** Radio del anillo exterior (sin corteza). */
  r: number;
  /** Semilla del contorno del anillo exterior, para que la superficie calce con él. */
  k?: number;
}

/** Sombra proyectada y corteza con relieve: van debajo de los anillos. */
export function TroncoBase({ c, r, k = 0 }: Props) {
  const id = useId().replace(/:/g, '');
  const grietas = useMemo(() => {
    const rnd = azar(11);
    return Array.from({ length: 84 }, (_, i) => {
      const a = (i / 84) * Math.PI * 2 + (rnd() - 0.5) * 0.05;
      const [x1, y1] = polar(c, r + 5, a);
      const [x2, y2] = polar(c, r + 15 + rnd() * 9, a + (rnd() - 0.5) * 0.04);
      return { d: `M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`, w: 1.2 + rnd() * 2.2 };
    });
  }, [c, r]);

  return (
    <g aria-hidden="true">
      <defs>
        <filter id={`${id}sombra`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
        <radialGradient id={`${id}corteza`} cx="38%" cy="32%" r="78%">
          <stop offset="0.6" stopColor="#6e4a34" />
          <stop offset="1" stopColor="#24160f" />
        </radialGradient>
      </defs>
      <path className="tronco__sombra" d={contorno(c + 26, c + 34, r + 22, 1, 0, 1.5)} fill="#020a07" opacity={0.55} filter={`url(#${id}sombra)`} />
      <g className="tronco__anillo" style={{ ['--i' as string]: k }}>
        <path d={contorno(c, c, r + 22, 1, 0, 1.5, 160)} fill={`url(#${id}corteza)`} />
        <path d={contorno(c, c, r + 9, 2, 0.3, 1.2, 160)} fill="#4a3022" />
        <g stroke="#1d120c" strokeLinecap="round" opacity={0.75}>
          {grietas.map((g, i) => (
            <path key={i} d={g.d} strokeWidth={g.w} />
          ))}
        </g>
        <path d={contorno(c, c, r + 3, 3)} fill="#9a6a45" />
      </g>
    </g>
  );
}

/** Textura y luz sobre la madera: radios, grieta de secado, grano del corte y brillo. */
export function TroncoSuperficie({ c, r, k = 0 }: Props) {
  const id = useId().replace(/:/g, '');
  const { radios, grieta } = useMemo(() => {
    const rnd = azar(7);
    const radios = Array.from({ length: 150 }, () => {
      const a = rnd() * Math.PI * 2;
      const r1 = 18 + rnd() * r * 0.5;
      const r2 = r1 + 20 + rnd() * r * 0.6;
      const [x1, y1] = polar(c, r1, a);
      const [x2, y2] = polar(c, Math.min(r2, r - 4), a);
      return `M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`;
    }).join('');
    // Grieta de secado: una cuña que entra desde la corteza.
    const a = 2.45;
    const [p1x, p1y] = polar(c, r + 2, a - 0.035);
    const [p2x, p2y] = polar(c, r + 2, a + 0.03);
    const [m1x, m1y] = polar(c, r * 0.72, a + 0.012);
    const [m2x, m2y] = polar(c, r * 0.74, a - 0.008);
    const [px, py] = polar(c, r * 0.5, a + 0.02);
    const grieta = `M${p1x.toFixed(1)},${p1y.toFixed(1)}L${m2x.toFixed(1)},${m2y.toFixed(1)}L${px.toFixed(1)},${py.toFixed(1)}L${m1x.toFixed(1)},${m1y.toFixed(1)}L${p2x.toFixed(1)},${p2y.toFixed(1)}Z`;
    return { radios, grieta };
  }, [c, r]);

  const corte = contorno(c, c, r, k);

  return (
    <g className="tronco__volumen" aria-hidden="true" pointerEvents="none">
      <defs>
        <clipPath id={`${id}madera`}>
          <path d={corte} />
        </clipPath>
        <filter id={`${id}grano`} x="0" y="0" width="1" height="1">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.55" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0.24  0 0 0 0 0.13  0 0 0 0 0.06  1.6 0 0 0 -0.62" />
        </filter>
        <radialGradient id={`${id}luz`} cx="34%" cy="26%" r="80%">
          <stop offset="0" stopColor="#fff6e6" stopOpacity={0.32} />
          <stop offset="0.42" stopColor="#fff6e6" stopOpacity={0} />
          <stop offset="0.72" stopColor="#2a160b" stopOpacity={0} />
          <stop offset="1" stopColor="#2a160b" stopOpacity={0.34} />
        </radialGradient>
        <radialGradient id={`${id}borde`} cx="50%" cy="50%" r="50%">
          <stop offset="0.86" stopColor="#3b2213" stopOpacity={0} />
          <stop offset="1" stopColor="#3b2213" stopOpacity={0.4} />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${id}madera)`}>
        <rect x={c - r} y={c - r} width={r * 2} height={r * 2} filter={`url(#${id}grano)`} transform={`rotate(-14 ${c} ${c})`} opacity={0.55} />
        <path d={radios} stroke="#6b3d20" strokeWidth={0.8} opacity={0.16} />
        <path d={grieta} fill="#3a2214" opacity={0.75} />
        <rect x={c - r} y={c - r} width={r * 2} height={r * 2} fill={`url(#${id}borde)`} />
        <rect x={c - r} y={c - r} width={r * 2} height={r * 2} fill={`url(#${id}luz)`} />
      </g>
    </g>
  );
}

