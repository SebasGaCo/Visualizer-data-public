/**
 * Industria del Aserrío (INFOR): base anual de aserraderos por región,
 * tipo de aserradero y rango de producción.
 *
 * Comportamiento observado del portal: la consulta siempre devuelve todas
 * las regiones desglosadas (el filtro de región se ignora) y el desglose
 * depende de las variables pedidas:
 *  - V3/V4/V5 → filas por año × región × tipo × rango de producción.
 *  - V1/V2    → lo mismo, además desglosado por especie.
 * Por eso se hacen dos consultas por año y se generan dos conjuntos de datos.
 */

import { cleanText, sentenceCase, toNumber } from '../../lib/text.ts';
import type { ColumnSpec, Dataset, DatasetSpec, FetchContext, Row } from '../../types.ts';
import { fetchFormOptions, getOptions, isAllNode, query } from './client.ts';
import { INFOR_SOURCE, REGION_COLUMNS, regionFields } from './common.ts';

const VIEW = 'consultas_aserrios';

export type TipoAserradero = 'permanente' | 'movil_tradicional' | 'movil_portatil';
export type Tamano = 'sin_produccion' | 'pequeno' | 'mediano' | 'grande';

/** Umbrales de tamaño según producción anual (m³). Convención del proyecto. */
export const UMBRAL_PEQUENO_M3 = 5_000;
export const UMBRAL_MEDIANO_M3 = 50_000;

export function normalizeTipo(raw: unknown): TipoAserradero | null {
  const text = cleanText(raw).toLowerCase();
  if (text.includes('permanente')) return 'permanente';
  if (text.includes('port')) return 'movil_portatil';
  if (text.includes('tradicional')) return 'movil_tradicional';
  return null;
}

export interface RangoProduccion {
  etiqueta: string;
  min: number | null;
  max: number | null;
  tamano: Tamano;
}

const parseMiles = (value: string) => Number(value.replace(/\./g, ''));

/** Interpreta etiquetas como "Sin Producción", "Menor a 1.000", "1.001 - 3.000" o "Mayor a 300.000". */
export function parseRango(raw: unknown): RangoProduccion {
  const etiqueta = cleanText(raw);
  const lower = etiqueta.toLowerCase();
  const numbers = [...etiqueta.matchAll(/\d{1,3}(?:\.\d{3})*/g)].map((m) => parseMiles(m[0]));

  let min: number | null = null;
  let max: number | null = null;
  if (lower.startsWith('sin prod')) {
    min = 0;
    max = 0;
  } else if (lower.startsWith('menor') && numbers[0] !== undefined) {
    min = 0;
    max = numbers[0];
  } else if (lower.startsWith('mayor') && numbers[0] !== undefined) {
    min = numbers[0];
    max = null;
  } else if (numbers.length >= 2) {
    min = numbers[0]!;
    max = numbers[1]!;
  }

  let tamano: Tamano;
  if (max === 0) tamano = 'sin_produccion';
  else if (max !== null && max <= UMBRAL_PEQUENO_M3) tamano = 'pequeno';
  else if (max !== null && max <= UMBRAL_MEDIANO_M3) tamano = 'mediano';
  else tamano = 'grande';

  return { etiqueta, min, max, tamano };
}

const BASE_COLUMNS: ColumnSpec[] = [
  { name: 'anio', type: 'integer', description: 'Año de referencia.' },
  ...REGION_COLUMNS,
  {
    name: 'tipo_aserradero',
    type: 'string',
    description: 'Tipo según movilidad: permanente, movil_tradicional o movil_portatil.',
  },
  { name: 'rango_produccion', type: 'string', description: 'Rango de producción anual según INFOR (m³).' },
  { name: 'rango_min_m3', type: 'integer', description: 'Límite inferior del rango de producción.', unit: 'm3' },
  {
    name: 'rango_max_m3',
    type: 'integer',
    description: 'Límite superior del rango de producción (vacío si no tiene tope).',
    unit: 'm3',
  },
  {
    name: 'tamano',
    type: 'string',
    description: `Tamaño derivado del rango: sin_produccion, pequeno (≤ ${UMBRAL_PEQUENO_M3.toLocaleString('es-CL')} m³), mediano (≤ ${UMBRAL_MEDIANO_M3.toLocaleString('es-CL')} m³) o grande.`,
  },
];

export const ESTRUCTURA_SPEC: DatasetSpec = {
  id: 'aserrio_estructura',
  title: 'Industria del aserrío por región, tipo y tamaño',
  description:
    'Producción de madera aserrada, consumo de trozos, capacidad instalada, empleo y número de aserraderos trabajando y paralizados, por año, región, tipo de aserradero y rango de producción.',
  source: INFOR_SOURCE,
  frequency: 'anual',
  key: ['anio', 'region_codigo', 'region', 'tipo_aserradero', 'rango_min_m3', 'rango_max_m3'],
  columns: [
    ...BASE_COLUMNS,
    { name: 'produccion_m3', type: 'number', description: 'Producción de madera aserrada.', unit: 'm3' },
    { name: 'consumo_trozos_m3', type: 'number', description: 'Consumo de trozos (materia prima).', unit: 'm3' },
    {
      name: 'capacidad_instalada_m3',
      type: 'number',
      description: 'Capacidad instalada teórica a un turno.',
      unit: 'm3',
    },
    { name: 'empleo_personas', type: 'integer', description: 'Personas ocupadas.', unit: 'personas' },
    { name: 'aserraderos_trabajando', type: 'integer', description: 'Aserraderos que trabajaron en el año.' },
    { name: 'aserraderos_paralizados', type: 'integer', description: 'Aserraderos paralizados en el año.' },
  ],
};

export const ESPECIES_SPEC: DatasetSpec = {
  id: 'aserrio_especies',
  title: 'Producción y consumo del aserrío por especie',
  description:
    'Producción de madera aserrada y consumo de trozos por año, región, tipo de aserradero, rango de producción y especie.',
  source: INFOR_SOURCE,
  frequency: 'anual',
  key: ['anio', 'region_codigo', 'region', 'tipo_aserradero', 'rango_min_m3', 'rango_max_m3', 'grupo_especie', 'especie'],
  columns: [
    ...BASE_COLUMNS,
    { name: 'grupo_especie', type: 'string', description: 'Grupo de especies (Pino radiata, Eucalipto, Nativa, Exótica...).' },
    { name: 'especie', type: 'string', description: 'Especie.' },
    { name: 'produccion_m3', type: 'number', description: 'Producción de madera aserrada.', unit: 'm3' },
    { name: 'consumo_trozos_m3', type: 'number', description: 'Consumo de trozos (materia prima).', unit: 'm3' },
  ],
};

function baseFields(raw: Record<string, unknown>, ctx: FetchContext, warned: Set<string>): Row {
  const rango = parseRango(raw.NESTRATO_SALIDA);
  const tipo = normalizeTipo(raw.TIPO_MOVILIDAD);
  if (!tipo) ctx.warn(`Tipo de aserradero no reconocido: "${cleanText(raw.TIPO_MOVILIDAD)}"`);
  return {
    anio: toNumber(raw.ANO),
    ...regionFields(raw.REGION, ctx.warn, warned),
    tipo_aserradero: tipo,
    rango_produccion: rango.etiqueta,
    rango_min_m3: rango.min,
    rango_max_m3: rango.max,
    tamano: rango.tamano,
  };
}

export function normalizeEstructura(raw: Record<string, unknown>, ctx: FetchContext, warned: Set<string>): Row {
  return {
    ...baseFields(raw, ctx, warned),
    produccion_m3: toNumber(raw.PRODUCCION_TOTAL),
    consumo_trozos_m3: toNumber(raw.VOLUMEN_TOTAL),
    capacidad_instalada_m3: toNumber(raw.CAPACIDAD_INSTALADA_TEORICA),
    empleo_personas: toNumber(raw.OCUPACION_TOTAL),
    aserraderos_trabajando: toNumber(raw.NRO_ASERRADEROST),
    aserraderos_paralizados: toNumber(raw.NRO_ASERRADEROSP),
  };
}

export function normalizeEspecie(raw: Record<string, unknown>, ctx: FetchContext, warned: Set<string>): Row {
  return {
    ...baseFields(raw, ctx, warned),
    grupo_especie: sentenceCase(raw.GRUPO_ESPECIE),
    especie: sentenceCase(raw.NOMBRE_ESPECIE),
    produccion_m3: toNumber(raw.PRODUCCION_ESPECIE),
    consumo_trozos_m3: toNumber(raw.VOLUMEN_ESPECIE),
  };
}

export async function fetchAserrio(ctx: FetchContext): Promise<Dataset[]> {
  const options = await fetchFormOptions(VIEW);
  const years = getOptions(options, 'vanos')
    .map((n) => Number(n.key))
    .filter((y) => Number.isInteger(y) && (ctx.desde === undefined || y >= ctx.desde))
    .sort((a, b) => a - b);

  // Filtros que el portal exige pero que no alteran el resultado: se envía "Todos".
  const allKey = (field: string) => getOptions(options, field).find((n) => isAllNode(n.key))?.key ?? '';
  const fixed = {
    vregiones: allKey('vregiones'),
    vmovilidad: allKey('vmovilidad'),
    vestratos: allKey('vestratos'),
    vespecies: allKey('vespecies'),
    vdestinoprod: allKey('vdestinoprod'),
    vmodalidadabas: allKey('vmodalidadabas'),
  };

  const warned = new Set<string>();
  const estructura: Row[] = [];
  const especies: Row[] = [];

  for (const year of years) {
    const rawEstructura = await query(VIEW, { ...fixed, vanos: String(year), vvariables: 'V1,V2,V3,V4,V5' });
    // Con las cinco variables el portal entrega los totales (sin especie).
    estructura.push(...rawEstructura.map((r) => normalizeEstructura(r, ctx, warned)));

    const rawEspecies = await query(VIEW, { ...fixed, vanos: String(year), vvariables: 'V1,V2' });
    especies.push(...rawEspecies.map((r) => normalizeEspecie(r, ctx, warned)));

    ctx.log(`  aserrío ${year}: ${rawEstructura.length} filas de estructura, ${rawEspecies.length} por especie`);
  }

  return [
    { spec: ESTRUCTURA_SPEC, rows: estructura },
    { spec: ESPECIES_SPEC, rows: especies },
  ];
}
