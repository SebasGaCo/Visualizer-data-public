/**
 * Exportaciones Forestales (INFOR): base mensual construida a partir de los
 * documentos únicos de salida (DUS) de Aduanas, con volumen y valor FOB.
 *
 * Se descargan los grupos ligados al aserrío: madera aserrada, madera
 * cepillada y trozos para aserrar.
 *
 * Comportamiento observado: el portal solo devuelve filas si se envían las
 * claves de producto y de mes individuales (las claves de grupo o "Todos los
 * meses" por sí solas devuelven 0 filas).
 */

import { cleanName, cleanText, round, sentenceCase, toNumber, toPeriod } from '../../lib/text.ts';
import type { Dataset, DatasetSpec, FetchContext, Row } from '../../types.ts';
import { fetchFormOptions, getOptions, isAllNode, query } from './client.ts';
import { INFOR_SOURCE, cleanUnit } from './common.ts';

const VIEW = 'consultas_exportaciones';

/** Grupos de producto ligados al aserrío, por su nombre en el portal. */
export const GRUPOS_PRODUCTO = ['Madera Aserrada', 'Madera Cepillada', 'Trozos Para Aserrar y Hacer Chapas'];

export const EXPORTACIONES_SPEC: DatasetSpec = {
  id: 'exportaciones',
  title: 'Exportaciones de madera aserrada, cepillada y trozos',
  description:
    'Volumen y valor FOB mensual de las exportaciones chilenas de madera aserrada, madera cepillada y trozos para aserrar, por producto, especie y país de destino.',
  source: INFOR_SOURCE,
  frequency: 'mensual',
  key: ['periodo', 'grupo_producto', 'producto', 'grupo_especie', 'especie', 'pais_destino', 'unidad'],
  columns: [
    { name: 'periodo', type: 'period', description: 'Periodo de referencia (AAAA-MM).' },
    { name: 'anio', type: 'integer', description: 'Año.' },
    { name: 'mes', type: 'integer', description: 'Mes.' },
    { name: 'trimestre', type: 'integer', description: 'Trimestre (1 a 4).' },
    { name: 'grupo_producto', type: 'string', description: 'Grupo de producto (p. ej. Madera aserrada).' },
    { name: 'producto', type: 'string', description: 'Producto (p. ej. Madera aserrada tablones).' },
    { name: 'grupo_especie', type: 'string', description: 'Grupo de especies.' },
    { name: 'especie', type: 'string', description: 'Especie.' },
    { name: 'pais_destino', type: 'string', description: 'País de destino.' },
    { name: 'unidad', type: 'string', description: 'Unidad del volumen (m3, ton...).' },
    { name: 'volumen', type: 'number', description: 'Volumen exportado, en la unidad indicada.' },
    { name: 'valor_fob_usd', type: 'number', description: 'Valor FOB.', unit: 'USD' },
    {
      name: 'precio_fob_usd',
      type: 'number',
      description: 'Precio FOB promedio por unidad de volumen (valor FOB / volumen).',
      unit: 'USD',
    },
  ],
};

const TRIMESTRES: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4 };

export function normalizeExportacion(raw: Record<string, unknown>): Row {
  const anio = toNumber(raw.ano);
  const mes = toNumber(raw.mes);
  const volumen = toNumber(raw.volumen);
  const fob = toNumber(raw.valor_fob);
  return {
    periodo: anio !== null && mes !== null ? toPeriod(anio, mes) : null,
    anio,
    mes,
    trimestre: TRIMESTRES[cleanText(raw.trimestre)] ?? (mes !== null ? Math.ceil(mes / 3) : null),
    grupo_producto: sentenceCase(raw.nombre_grupo),
    producto: sentenceCase(raw.nombre_producto),
    grupo_especie: sentenceCase(raw.grupo_especie),
    especie: sentenceCase(raw.nombre_especie),
    pais_destino: cleanName(raw.nombre_pais),
    unidad: cleanUnit(raw.unidad),
    volumen,
    valor_fob_usd: fob,
    precio_fob_usd: volumen && fob !== null ? round(fob / volumen, 2) : null,
  };
}

export async function fetchExportaciones(ctx: FetchContext): Promise<Dataset[]> {
  const options = await fetchFormOptions(VIEW);
  const productNodes = getOptions(options, 'vproductos');

  const wanted = new Set(GRUPOS_PRODUCTO.map((g) => g.toLowerCase()));
  const groups = productNodes.filter((n) => n.isGroup && wanted.has(cleanText(n.label).toLowerCase()));
  if (groups.length !== GRUPOS_PRODUCTO.length) {
    ctx.warn(
      `Se esperaban ${GRUPOS_PRODUCTO.length} grupos de producto y se encontraron ${groups.length}: ${groups.map((g) => g.label).join(', ')}`,
    );
  }
  const groupKeys = new Set(groups.map((g) => g.key));
  const products = productNodes.filter((n) => n.parent !== null && groupKeys.has(n.parent)).map((n) => n.key);
  const months = getOptions(options, 'vmeses')
    .filter((n) => /^\d+$/.test(n.key))
    .map((n) => n.key);
  const allKey = (field: string) => getOptions(options, field).find((n) => isAllNode(n.key))?.key ?? '';

  const fixed = {
    vmeses: months.join(','),
    vproductos: products.join(','),
    vespecies: allKey('vespecies'),
    vpaises: allKey('vpaises'),
  };

  const years = getOptions(options, 'vanos')
    .map((n) => Number(n.key))
    .filter((y) => Number.isInteger(y) && (ctx.desde === undefined || y >= ctx.desde))
    .sort((a, b) => a - b);

  const rows: Row[] = [];
  for (const year of years) {
    const raw = await query(VIEW, { ...fixed, vanos: String(year) });
    rows.push(...raw.map(normalizeExportacion));
    ctx.log(`  exportaciones ${year}: ${raw.length} filas`);
  }

  return [{ spec: EXPORTACIONES_SPEC, rows }];
}
