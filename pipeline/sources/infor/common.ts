/** Normalizaciones compartidas por los conectores de INFOR. */

import { findRegion } from '../../lib/regions.ts';
import { cleanText } from '../../lib/text.ts';
import type { ColumnSpec, Row } from '../../types.ts';

export const INFOR_SOURCE = {
  name: 'Instituto Forestal (INFOR) – Datos en Línea',
  url: 'https://wef.infor.cl/index.php/consultas-en-linea',
};

export const REGION_COLUMNS: ColumnSpec[] = [
  { name: 'region_codigo', type: 'string', description: 'Código oficial de la región (CUT, dos dígitos).' },
  { name: 'region', type: 'string', description: 'Nombre normalizado de la región.' },
];

/** Normaliza la región; si no se reconoce, conserva el nombre original y avisa una sola vez. */
export function regionFields(raw: unknown, warn: (m: string) => void, warned: Set<string>): Row {
  const region = findRegion(raw);
  if (region) return { region_codigo: region.codigo, region: region.nombre };
  const name = cleanText(raw);
  if (!warned.has(name)) {
    warned.add(name);
    warn(`Región no reconocida: "${name}". Se conserva sin código.`);
  }
  return { region_codigo: null, region: name || null };
}

/** Normaliza unidades como "  (m3)  " → "m3". */
export function cleanUnit(raw: unknown): string | null {
  const unit = cleanText(raw).replace(/^\((.*)\)$/, '$1').trim();
  return unit === '' ? null : unit;
}
