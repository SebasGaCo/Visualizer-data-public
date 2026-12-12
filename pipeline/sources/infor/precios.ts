/**
 * Precios de Productos Forestales (INFOR): precios del mercado interno en
 * pesos chilenos, con publicación trimestral (marzo, junio, septiembre y
 * diciembre; algunos años antiguos usan otros meses).
 *
 * Se descargan solo los grupos ligados al aserrío: trozos, madera aserrada,
 * madera dimensionada/cepillada y subproductos de aserradero.
 *
 * Comportamiento observado: el portal exige enviar las claves tal como las
 * marca el árbol al seleccionar un grupo (la clave del grupo y las de sus
 * hijos), y todas las plazas de venta; si falta alguna devuelve 0 filas.
 */

import { cleanName, cleanText, sentenceCase, toNumber, toPeriod } from '../../lib/text.ts';
import type { Dataset, DatasetSpec, FetchContext, Row } from '../../types.ts';
import { fetchFormOptions, getOptions, query, withChildren } from './client.ts';
import { INFOR_SOURCE, REGION_COLUMNS, cleanUnit, regionFields } from './common.ts';

const VIEW = 'consultas_precios';

/** Grupos de producto ligados al aserrío, por su nombre en el portal. */
export const GRUPOS_PRODUCTO = [
  'Madera en trozos',
  'Madera aserrada',
  'Madera dimensionada y cepillada',
  'Subproductos de aserradero',
];

export const PRECIOS_SPEC: DatasetSpec = {
  id: 'precios',
  title: 'Precios de trozos y productos del aserrío',
  description:
    'Precios nominales en pesos chilenos de trozos (aserrables, pulpables, etc.), madera aserrada, madera dimensionada y cepillada, y subproductos de aserradero, por región, provincia, especie y punto de venta.',
  source: INFOR_SOURCE,
  frequency: 'trimestral',
  key: [
    'periodo',
    'region_codigo',
    'provincia',
    'grupo_producto',
    'producto',
    'grupo_especie',
    'especie',
    'especificacion',
    'punto_venta',
    'unidad',
  ],
  columns: [
    { name: 'periodo', type: 'period', description: 'Periodo de referencia (AAAA-MM).' },
    { name: 'anio', type: 'integer', description: 'Año.' },
    { name: 'mes', type: 'integer', description: 'Mes.' },
    ...REGION_COLUMNS,
    { name: 'provincia', type: 'string', description: 'Provincia.' },
    { name: 'grupo_producto', type: 'string', description: 'Grupo de producto (p. ej. Madera en trozos).' },
    { name: 'producto', type: 'string', description: 'Producto (p. ej. Trozos para aserrar).' },
    { name: 'grupo_especie', type: 'string', description: 'Grupo de especies.' },
    { name: 'especie', type: 'string', description: 'Especie.' },
    { name: 'especificacion', type: 'string', description: 'Especificación del producto (dimensiones, condición...).' },
    { name: 'punto_venta', type: 'string', description: 'Lugar de referencia del precio (puesto aserradero, planta, cancha...).' },
    { name: 'unidad', type: 'string', description: 'Unidad del precio ($/m3, $/mr, $/t, $/pulg...).' },
    { name: 'precio_clp', type: 'number', description: 'Precio (o precio mínimo si existe máximo).', unit: 'CLP' },
    { name: 'precio_max_clp', type: 'number', description: 'Precio máximo informado, si existe.', unit: 'CLP' },
  ],
};

export function normalizePrecio(raw: Record<string, unknown>, ctx: FetchContext, warned: Set<string>): Row {
  const anio = toNumber(raw.ano);
  const mes = toNumber(raw.mes);
  return {
    periodo: anio !== null && mes !== null ? toPeriod(anio, mes) : null,
    anio,
    mes,
    ...regionFields(raw.REGION, ctx.warn, warned),
    provincia: cleanName(raw.nombre_provincia),
    grupo_producto: sentenceCase(raw.titulo),
    producto: sentenceCase(raw.subtitulo),
    grupo_especie: sentenceCase(raw.grupo_especie),
    especie: sentenceCase(raw.nombre_especie),
    especificacion: cleanName(raw.especificacion),
    punto_venta: sentenceCase(raw.nombre_plaza),
    unidad: cleanUnit(raw.unidad),
    precio_clp: toNumber(raw.precio),
    precio_max_clp: toNumber(raw.preciomaximo),
  };
}

export async function fetchPrecios(ctx: FetchContext): Promise<Dataset[]> {
  const options = await fetchFormOptions(VIEW);
  const yearNodes = getOptions(options, 'vanos');
  const productNodes = getOptions(options, 'vproductos');

  const wanted = new Set(GRUPOS_PRODUCTO.map((g) => g.toLowerCase()));
  const productGroups = productNodes.filter((n) => n.isGroup && wanted.has(cleanText(n.label).toLowerCase()));
  if (productGroups.length !== GRUPOS_PRODUCTO.length) {
    ctx.warn(
      `Se esperaban ${GRUPOS_PRODUCTO.length} grupos de producto y se encontraron ${productGroups.length}: ${productGroups.map((g) => g.label).join(', ')}`,
    );
  }

  const allKeys = (field: string) => getOptions(options, field).map((n) => n.key).join(',');
  const fixed = {
    vregiones: allKeys('vregiones'),
    vespecies: allKeys('vespecies'),
    vplazas: allKeys('vplazas'),
    vproductos: withChildren(productNodes, productGroups.map((g) => g.key)).join(','),
  };

  // Los años son grupos ("G2025") con sus meses como hijos ("2025;3").
  const years = yearNodes
    .filter((n) => n.isGroup)
    .map((n) => ({ key: n.key, year: Number(n.key.replace(/^G/, '')) }))
    .filter(({ year }) => Number.isInteger(year) && (ctx.desde === undefined || year >= ctx.desde))
    .sort((a, b) => a.year - b.year);

  const warned = new Set<string>();
  const rows: Row[] = [];
  for (const { key, year } of years) {
    const raw = await query(VIEW, { ...fixed, vanos: withChildren(yearNodes, [key]).join(',') });
    rows.push(...raw.map((r) => normalizePrecio(r, ctx, warned)));
    ctx.log(`  precios ${year}: ${raw.length} filas`);
  }

  return [{ spec: PRECIOS_SPEC, rows }];
}
