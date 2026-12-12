/**
 * Indicadores económicos desde mindicador.cl (datos del Banco Central de
 * Chile): dólar observado y UF, promediados por mes. Sirven para convertir
 * los precios en pesos a USD o UF.
 */

import { getJson } from '../lib/http.ts';
import { round, toPeriod } from '../lib/text.ts';
import type { Dataset, DatasetSpec, FetchContext, Row } from '../types.ts';

const BASE_URL = 'https://mindicador.cl/api';
/** Primer año descargado: coincide con el inicio de la serie de precios de INFOR. */
export const ANIO_INICIO = 1990;

export const INDICADORES_SPEC: DatasetSpec = {
  id: 'indicadores',
  title: 'Dólar observado y UF (promedios mensuales)',
  description: 'Promedio mensual del dólar observado y de la UF en pesos chilenos, para convertir precios a USD o UF.',
  source: { name: 'mindicador.cl (datos del Banco Central de Chile)', url: 'https://mindicador.cl' },
  frequency: 'mensual',
  key: ['periodo'],
  columns: [
    { name: 'periodo', type: 'period', description: 'Periodo (AAAA-MM).' },
    { name: 'anio', type: 'integer', description: 'Año.' },
    { name: 'mes', type: 'integer', description: 'Mes.' },
    { name: 'dolar_clp', type: 'number', description: 'Promedio mensual del dólar observado.', unit: 'CLP/USD' },
    { name: 'uf_clp', type: 'number', description: 'Promedio mensual de la UF.', unit: 'CLP/UF' },
  ],
};

interface MindicadorResponse {
  serie?: { fecha: string; valor: number }[];
}

/** Promedia una serie diaria por mes: { "2024-01": 900.5, ... }. */
export function monthlyAverage(serie: { fecha: string; valor: number }[]): Map<string, number> {
  const sums = new Map<string, { total: number; count: number }>();
  for (const { fecha, valor } of serie) {
    if (typeof valor !== 'number' || !Number.isFinite(valor)) continue;
    // Las fechas vienen en UTC (03:00Z = medianoche en Chile); el día calendario es el de la fecha UTC.
    const period = fecha.slice(0, 7);
    const entry = sums.get(period) ?? { total: 0, count: 0 };
    entry.total += valor;
    entry.count += 1;
    sums.set(period, entry);
  }
  return new Map([...sums].map(([period, { total, count }]) => [period, total / count]));
}

async function fetchSerie(indicador: string, year: number): Promise<Map<string, number>> {
  const response = await getJson<MindicadorResponse>(`${BASE_URL}/${indicador}/${year}`);
  return monthlyAverage(response.serie ?? []);
}

export async function fetchIndicadores(ctx: FetchContext): Promise<Dataset[]> {
  const currentYear = new Date().getFullYear();
  const start = Math.max(ANIO_INICIO, ctx.desde ?? ANIO_INICIO);
  const rows: Row[] = [];

  for (let year = start; year <= currentYear; year++) {
    const dolar = await fetchSerie('dolar', year);
    const uf = await fetchSerie('uf', year);
    const periods = new Set([...dolar.keys(), ...uf.keys()]);
    for (let month = 1; month <= 12; month++) {
      const period = toPeriod(year, month);
      if (!periods.has(period)) continue;
      rows.push({
        periodo: period,
        anio: year,
        mes: month,
        dolar_clp: round(dolar.get(period) ?? null, 2),
        uf_clp: round(uf.get(period) ?? null, 2),
      });
    }
    ctx.log(`  indicadores ${year}: ${periods.size} meses`);
  }

  return [{ spec: INDICADORES_SPEC, rows }];
}
