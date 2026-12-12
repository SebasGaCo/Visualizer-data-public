const nf = (min: number, max: number) =>
  new Intl.NumberFormat('es-CL', { minimumFractionDigits: min, maximumFractionDigits: max });

const entero = nf(0, 0);
const dos = nf(2, 2);
const uno = nf(1, 1);

export const fmtEntero = (v: number): string => entero.format(Math.round(v));
export const fmtMillones = (v: number, d = 2): string => (d === 1 ? uno : dos).format(v / 1e6);
export const fmtPct = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${entero.format(Math.abs(Math.round(v * 100)))}%`;

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function fmtPeriodo(periodo: string): string {
  const [a, m] = periodo.split('-').map(Number) as [number, number];
  const mes = MESES[m - 1] ?? '';
  return `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${a}`;
}

export function fmtFecha(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

export function fmtPrecio(v: number, moneda: 'clp' | 'usd' | 'uf'): string {
  if (moneda === 'clp') return `$${entero.format(Math.round(v))}`;
  if (moneda === 'usd') return `USD ${nf(0, 0).format(Math.round(v))}`;
  return `${nf(2, 2).format(v)} UF`;
}
