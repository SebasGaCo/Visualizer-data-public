// Mapa esquemático de las regiones forestales, de Maule a Los Lagos.
// Los límites están simplificados a mano (costa, frontera cordillerana y
// cortes regionales aproximados); sirven para orientarse, no para medir.

type LatLon = [number, number];

const COSTA: LatLon[] = [
  [34.75, -72.08], [35.0, -72.2], [35.33, -72.42], [35.6, -72.6], [35.85, -72.68], [36.13, -72.8],
  [36.4, -72.87], [36.62, -72.96], [36.72, -73.12], [36.85, -73.17], [37.0, -73.15], [37.22, -73.3],
  [37.15, -73.58], [37.45, -73.64], [37.61, -73.66], [37.9, -73.58], [38.1, -73.5], [38.34, -73.5],
  [38.6, -73.45], [38.78, -73.4], [39.0, -73.27], [39.39, -73.22], [39.65, -73.33], [39.87, -73.42],
  [40.1, -73.68], [40.35, -73.72], [40.57, -73.75], [40.9, -73.85], [41.2, -73.88], [41.5, -73.84],
  [41.65, -73.62], [41.8, -73.5], [41.76, -73.15], [41.55, -72.98], [41.6, -72.62], [41.96, -72.47],
  [42.3, -72.6], [42.6, -72.74], [42.92, -72.71], [43.3, -72.86], [43.7, -72.95], [44.05, -73.0],
];

const ANDES: LatLon[] = [
  [34.75, -70.05], [35.0, -70.35], [35.3, -70.5], [35.6, -70.4], [35.9, -70.52], [36.2, -70.8],
  [36.5, -71.0], [36.9, -71.1], [37.2, -71.15], [37.5, -71.05], [37.8, -71.05], [38.1, -71.0],
  [38.4, -70.88], [38.7, -71.1], [39.0, -71.3], [39.3, -71.5], [39.6, -71.6], [39.9, -71.65],
  [40.2, -71.85], [40.6, -71.95], [41.0, -71.85], [41.4, -71.85], [41.8, -71.75], [42.2, -71.75],
  [42.6, -71.8], [43.0, -71.85], [43.4, -71.75], [43.8, -71.7], [44.05, -71.62],
];

const CHILOE: LatLon[] = [
  [41.8, -73.95], [41.86, -73.5], [42.2, -73.38], [42.6, -73.58], [43.1, -73.52], [43.42, -73.8],
  [43.25, -74.3], [42.6, -74.2], [42.1, -74.16], [41.8, -73.95],
];

/** Límite norte y sur de cada región: [latitud en la costa, latitud en la cordillera]. */
const LIMITES: LatLon[] = [
  [34.75, 34.75], [36.0, 36.35], [36.55, 37.15], [38.4, 37.8], [39.4, 39.65], [40.3, 40.75], [44.05, 44.05],
];

/** Posición del tocón de cada región (latitud, longitud), en el orden de REGIONES_MAPA. */
const CENTROS: LatLon[] = [
  [35.55, -71.55], [36.45, -71.95], [37.5, -72.45], [38.75, -72.35], [40.0, -72.55], [41.0, -72.85],
];

export const REGIONES_MAPA = ['07', '16', '08', '09', '14', '10'] as const;

function catmullRom(p: LatLon[], n = 5): LatLon[] {
  const out: LatLon[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)]!, p1 = p[i]!, p2 = p[i + 1]!, p3 = p[Math.min(p.length - 1, i + 2)]!;
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) =>
        0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(p[p.length - 1]!);
  return out;
}

const costa = catmullRom(COSTA);
const andes = catmullRom(ANDES);

function corte(arr: LatLon[], lat: number): number {
  for (let i = 0; i < arr.length - 1; i++) {
    const a = arr[i]![0], b = arr[i + 1]![0];
    if (a <= lat && b >= lat && b > a) return i + (lat - a) / (b - a);
  }
  return arr.length - 1;
}

function punto(arr: LatLon[], f: number): LatLon {
  const i = Math.floor(f), t = f - i;
  const a = arr[i]!, b = arr[Math.min(i + 1, arr.length - 1)]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function tramo(arr: LatLon[], f1: number, f2: number): LatLon[] {
  const out = [punto(arr, f1)];
  for (let i = Math.ceil(f1); i < f2; i++) if (i > f1) out.push(arr[i]!);
  out.push(punto(arr, f2));
  return out;
}

export const MAPA_ANCHO = 366;
export const MAPA_ALTO = 973;
const K = 104;
const x = (lon: number) => (lon + 74.4) * K * 0.78;
const y = (lat: number) => (lat - 34.75) * K;
const d = (pts: LatLon[]) => 'M' + pts.map(([la, lo]) => `${x(lo).toFixed(1)},${y(la).toFixed(1)}`).join('L') + 'Z';

export const MAPA = {
  regiones: REGIONES_MAPA.map((codigo, i) => {
    const [c1, a1] = LIMITES[i]!, [c2, a2] = LIMITES[i + 1]!;
    const oeste = tramo(costa, corte(costa, c1), corte(costa, c2));
    const este = tramo(andes, corte(andes, a1), corte(andes, a2)).reverse();
    const [la, lo] = CENTROS[i]!;
    return { codigo, path: d([...oeste, ...este]), cx: x(lo), cy: y(la) };
  }),
  chiloe: d(catmullRom(CHILOE, 4)),
  latitudes: [35, 37, 39, 41, 43].map((lat) => ({ lat, y: y(lat) })),
};

// ---------------------------------------------------------------------------
// Anillos de crecimiento
// ---------------------------------------------------------------------------

/** Contorno orgánico y cerrado de radio R, con una leve ondulación que se repite en todos los anillos. */
export function contorno(cx: number, cy: number, R: number, k: number, fase = 0, amp = 1, n = 96): string {
  let s = '';
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const rr = R * (1 + amp * (0.016 * Math.sin(3 * t + 0.7 + fase) + 0.009 * Math.sin(5 * t + 2.1 + fase) + 0.005 * Math.sin(9 * t + k * 0.3)));
    s += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(t)).toFixed(1)},${(cy + rr * Math.sin(t)).toFixed(1)}`;
  }
  return s + 'Z';
}

export function mezcla(a: string, b: string, t: number): string {
  const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const A = h(a), B = h(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i]! - v) * t).toString(16).padStart(2, '0')).join('');
}

export const madera = {
  temprana: (t: number) => mezcla('#D49A62', '#F1D6AC', t),
  tardia: (t: number) => mezcla('#A8693E', '#CC9A66', t),
};

/**
 * Pino radiata: madera clara color crema, más tostada en el duramen (centro) y
 * más pálida en la albura (anillos exteriores). La madera tardía es una línea
 * fina y oscura al final de cada anillo.
 */
const suave = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

export const radiata = {
  /** t: 0 en el centro, 1 en el anillo exterior. */
  temprana: (t: number) => mezcla(mezcla('#D9B47C', '#E8CC98', Math.min(1, t / 0.6)), '#F3E4C0', suave(0.55, 0.85, t)),
  tardia: (t: number) => mezcla(mezcla('#8E5E33', '#A2723F', Math.min(1, t / 0.6)), '#B88E58', suave(0.55, 0.85, t)),
};
