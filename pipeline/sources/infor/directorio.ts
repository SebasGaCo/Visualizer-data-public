/**
 * Directorio de la Industria Forestal Primaria (INFOR), en su edición más
 * reciente publicada en Excel.
 *
 * Condiciones de la fuente (indicadas en el propio archivo): se autoriza su
 * uso mencionando a INFOR como fuente; se prohíbe la comercialización o
 * publicidad de toda o parte de la base.
 *
 * Criterio de publicación de este pipeline:
 * - Solo aserraderos.
 * - Se publican por nombre únicamente los titulares con forma societaria
 *   declarada (S.A., SpA, Ltda., EIRL, sociedad, cooperativa, etc.). Los demás
 *   suelen ser personas naturales y se cuentan de forma agregada.
 * - No se publican dirección, teléfonos, correos ni sitio web; quien los
 *   necesite puede consultarlos en el directorio original de INFOR.
 */

import { request } from '../../lib/http.ts';
import { readFirstSheet } from '../../lib/xlsx.ts';
import { cleanText } from '../../lib/text.ts';
import type { Dataset, DatasetSpec, FetchContext, Row } from '../../types.ts';
import { REGION_COLUMNS, regionFields } from './common.ts';

export const DIRECTORIO_SOURCE = {
  name: 'Instituto Forestal (INFOR) – Directorio de la Industria Forestal Primaria',
  url: 'https://wef.infor.cl/index.php/publicaciones/boletines-estadisticos/directorio-industria-forestal',
};

const FILE_URL = (anio: number) =>
  `https://wef.infor.cl/?option=com_wef&task=GetFile&format=raw&id=85&f=17&n=${anio}%20excel`;

/** Primera edición disponible en Excel. */
const PRIMERA_EDICION = 2011;

export const DIRECTORIO_SPEC: DatasetSpec = {
  id: 'directorio_aserraderos',
  title: 'Directorio de aserraderos (sociedades)',
  description:
    'Aserraderos trabajando con titular con forma societaria, según la última edición del Directorio de la Industria Forestal Primaria de INFOR: región, provincia, ciudad, rango de producción anual, productos y especies. No incluye personas naturales ni datos de contacto.',
  source: DIRECTORIO_SOURCE,
  frequency: 'anual',
  key: ['anio', 'region_codigo', 'razon_social', 'ciudad', 'produccion_rango', 'productos', 'especies'],
  columns: [
    { name: 'anio', type: 'integer', description: 'Año de la edición del directorio.' },
    ...REGION_COLUMNS,
    { name: 'provincia', type: 'string', description: 'Provincia.' },
    { name: 'ciudad', type: 'string', description: 'Ciudad o localidad.' },
    { name: 'razon_social', type: 'string', description: 'Razón social del titular, tal como la publica INFOR.' },
    { name: 'produccion_rango', type: 'string', description: 'Rango de producción anual informado por INFOR.', unit: 'm3 ssc' },
    { name: 'produccion_min', type: 'integer', description: 'Límite inferior del rango (0 si es "menor a").', unit: 'm3 ssc' },
    { name: 'produccion_max', type: 'integer', description: 'Límite superior del rango (vacío si es "mayor a").', unit: 'm3 ssc' },
    { name: 'productos', type: 'string', description: 'Productos elaborados.' },
    { name: 'especies', type: 'string', description: 'Especies utilizadas.' },
  ],
};

export const OTRAS_SPEC: DatasetSpec = {
  id: 'directorio_otras_industrias',
  title: 'Otras industrias de las sociedades aserradoras',
  description:
    'Plantas de astillas, postes y polines, tableros y chapas, y pulpa y papel de las mismas sociedades que figuran en el directorio de aserraderos, según la última edición del Directorio de la Industria Forestal Primaria de INFOR. Muestra qué otros procesos tiene cada empresa. No incluye personas naturales ni datos de contacto.',
  source: DIRECTORIO_SOURCE,
  frequency: 'anual',
  key: ['anio', 'industria', 'region_codigo', 'razon_social', 'ciudad', 'produccion_rango', 'productos', 'especies'],
  columns: [
    { name: 'anio', type: 'integer', description: 'Año de la edición del directorio.' },
    { name: 'industria', type: 'string', description: 'Industria según INFOR (Astillas, Postes y Polines, Tableros y Chapas, Pulpa y papel).' },
    ...REGION_COLUMNS,
    { name: 'provincia', type: 'string', description: 'Provincia.' },
    { name: 'ciudad', type: 'string', description: 'Ciudad o localidad.' },
    { name: 'razon_social', type: 'string', description: 'Razón social del titular, tal como la publica INFOR.' },
    { name: 'empresa', type: 'string', description: 'Razón social sin el nombre de la planta, para cruzar con el directorio de aserraderos.' },
    { name: 'produccion_rango', type: 'string', description: 'Rango de producción anual informado por INFOR.', unit: 'm3 ssc' },
    { name: 'produccion_min', type: 'integer', description: 'Límite inferior del rango.', unit: 'm3 ssc' },
    { name: 'produccion_max', type: 'integer', description: 'Límite superior del rango (vacío si es "mayor a").', unit: 'm3 ssc' },
    { name: 'productos', type: 'string', description: 'Productos elaborados.' },
    { name: 'especies', type: 'string', description: 'Especies utilizadas.' },
  ],
};

export const RESUMEN_SPEC: DatasetSpec = {
  id: 'directorio_resumen',
  title: 'Aserraderos del directorio por región y rango de producción',
  description:
    'Conteo de aserraderos de la última edición del Directorio de la Industria Forestal Primaria de INFOR, por región y rango de producción, separando titulares con forma societaria de los demás (en su mayoría personas naturales).',
  source: DIRECTORIO_SOURCE,
  frequency: 'anual',
  key: ['anio', 'region_codigo', 'produccion_rango'],
  columns: [
    { name: 'anio', type: 'integer', description: 'Año de la edición del directorio.' },
    ...REGION_COLUMNS,
    { name: 'produccion_rango', type: 'string', description: 'Rango de producción anual.', unit: 'm3 ssc' },
    { name: 'produccion_min', type: 'integer', description: 'Límite inferior del rango.', unit: 'm3 ssc' },
    { name: 'aserraderos', type: 'integer', description: 'Total de aserraderos.' },
    { name: 'sociedades', type: 'integer', description: 'Aserraderos con titular con forma societaria.' },
    { name: 'otros_titulares', type: 'integer', description: 'Aserraderos sin forma societaria declarada (en su mayoría personas naturales).' },
  ],
};

/**
 * Indica si un nombre declara una forma societaria. Es deliberadamente
 * conservador: ante la duda, el titular se trata como persona natural.
 */
export function esSociedad(nombre: string): boolean {
  const n = ` ${nombre.toLowerCase()} `;
  return (
    /[\s,.(](s\.?\s?a\.?|s\.?\s?p\.?\s?a\.?|ltda\.?|limitada|e\.?\s?i\.?\s?r\.?\s?l\.?|s\.?\s?r\.?\s?l\.?)[\s,.)]/.test(n) ||
    /[\s(](soc\.|sociedad|c[ií]a\.|compa[ñn][ií]a|cooperativa|corporaci[oó]n|fundaci[oó]n|asociaci[oó]n|comunidad|municipalidad|universidad|instituto)[\s,.)]/.test(n)
  );
}

/** Razón social sin el nombre de la planta: "CMPC Maderas SpA (Planta Mulchen)" → "CMPC Maderas SpA". */
export function nombreBase(razon: string): string {
  return razon.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

/** Convierte "1.001 - 3.000", "Menor a 1.000" o "Mayor a 300.000" en límites numéricos. */
export function parseRango(rango: string): { min: number | null; max: number | null } {
  const numeros = [...rango.matchAll(/\d[\d.]*/g)].map((m) => Number(m[0].replace(/\./g, '')));
  if (/menor/i.test(rango)) return { min: 0, max: numeros[0] ?? null };
  if (/mayor/i.test(rango)) return { min: numeros[0] !== undefined ? numeros[0] + 1 : null, max: null };
  return { min: numeros[0] ?? null, max: numeros[1] ?? null };
}

/** Busca la edición más reciente publicada en Excel. */
async function descargarUltimaEdicion(ctx: FetchContext): Promise<{ anio: number; filas: string[][] }> {
  for (let anio = new Date().getFullYear() + 1; anio >= PRIMERA_EDICION; anio--) {
    try {
      const response = await request(FILE_URL(anio), { retries: 1 });
      const buffer = Buffer.from(await response.arrayBuffer());
      // Un .xlsx empieza con la firma ZIP "PK".
      if (buffer.length < 4 || buffer.readUInt32LE(0) !== 0x04034b50) continue;
      ctx.log(`  directorio: edición ${anio}`);
      return { anio, filas: readFirstSheet(buffer) };
    } catch {
      // Esa edición no existe todavía: se prueba la anterior.
    }
  }
  throw new Error('No se encontró ninguna edición del directorio en Excel.');
}

export async function fetchDirectorio(ctx: FetchContext): Promise<Dataset[]> {
  const { anio, filas } = await descargarUltimaEdicion(ctx);

  const inicio = filas.findIndex((fila) => cleanText(fila[0]).toUpperCase() === 'INDUSTRIA');
  if (inicio < 0) throw new Error('No se encontró la fila de encabezados del directorio.');
  const encabezados = filas[inicio]!.map((h) => cleanText(h).toUpperCase());
  const col = (nombre: string) => {
    const i = encabezados.indexOf(nombre);
    if (i < 0) throw new Error(`Falta la columna "${nombre}" en el directorio.`);
    return i;
  };
  const c = {
    industria: col('INDUSTRIA'),
    region: col('REGIÓN'),
    provincia: col('PROVINCIA'),
    razon: col('RAZÓN SOCIAL'),
    ciudad: col('CIUDAD'),
    produccion: col('PRODUCCIÓN ANUAL'),
    productos: col('PRODUCTOS'),
    especies: col('ESPECIES'),
  };

  const warned = new Set<string>();
  const sociedades: Row[] = [];
  const conteo = new Map<string, Row>();
  const otras: Row[] = [];

  for (const fila of filas.slice(inicio + 1)) {
    const industria = cleanText(fila[c.industria]);
    const razon = cleanText(fila[c.razon]);
    if (!razon || !industria) continue;

    if (industria !== 'Aserraderos') {
      if (!esSociedad(razon)) continue;
      const rangoOtra = cleanText(fila[c.produccion]) || null;
      const limites = parseRango(rangoOtra ?? '');
      otras.push({
        anio,
        industria,
        ...regionFields(fila[c.region], ctx.warn, warned),
        provincia: cleanText(fila[c.provincia]) || null,
        ciudad: cleanText(fila[c.ciudad]) || null,
        razon_social: razon,
        empresa: nombreBase(razon),
        produccion_rango: rangoOtra,
        produccion_min: limites.min,
        produccion_max: limites.max,
        productos: cleanText(fila[c.productos]) || null,
        especies: cleanText(fila[c.especies]) || null,
      });
      continue;
    }

    const region = regionFields(fila[c.region], ctx.warn, warned);
    const rango = cleanText(fila[c.produccion]) || null;
    const { min, max } = parseRango(rango ?? '');
    const sociedad = esSociedad(razon);

    const clave = `${region.region_codigo}|${rango}`;
    const fila_resumen = conteo.get(clave) ?? {
      anio,
      ...region,
      produccion_rango: rango,
      produccion_min: min,
      aserraderos: 0,
      sociedades: 0,
      otros_titulares: 0,
    };
    fila_resumen.aserraderos = Number(fila_resumen.aserraderos) + 1;
    if (sociedad) fila_resumen.sociedades = Number(fila_resumen.sociedades) + 1;
    else fila_resumen.otros_titulares = Number(fila_resumen.otros_titulares) + 1;
    conteo.set(clave, fila_resumen);

    if (!sociedad) continue;
    sociedades.push({
      anio,
      ...region,
      provincia: cleanText(fila[c.provincia]) || null,
      ciudad: cleanText(fila[c.ciudad]) || null,
      razon_social: razon,
      produccion_rango: rango,
      produccion_min: min,
      produccion_max: max,
      productos: cleanText(fila[c.productos]) || null,
      especies: cleanText(fila[c.especies]) || null,
    });
  }

  const total = [...conteo.values()].reduce((s, r) => s + Number(r.aserraderos), 0);
  ctx.log(`  directorio: ${total} aserraderos, ${sociedades.length} sociedades publicadas por nombre`);

  // Solo las otras plantas de empresas que también tienen aserradero.
  const aserradoras = new Set(sociedades.map((s) => nombreBase(String(s.razon_social))));
  const otrasDeAserradoras = otras.filter((o) => aserradoras.has(String(o.empresa)));
  ctx.log(`  directorio: ${otrasDeAserradoras.length} plantas de otras industrias de sociedades aserradoras`);

  return [
    { spec: DIRECTORIO_SPEC, rows: sociedades },
    { spec: OTRAS_SPEC, rows: otrasDeAserradoras },
    { spec: RESUMEN_SPEC, rows: [...conteo.values()] },
  ];
}
