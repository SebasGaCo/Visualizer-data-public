/** Validaciones de calidad sobre un conjunto de datos normalizado. */

import type { Dataset, Row } from '../types.ts';

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

const keyOf = (row: Row, key: string[]) => JSON.stringify(key.map((k) => row[k] ?? null));

/**
 * Revisa tipos declarados, filas duplicadas según la clave y columnas
 * completamente vacías. Los duplicados exactos se eliminan (devuelve las
 * filas limpias); los duplicados con valores distintos se reportan.
 */
export function validateDataset(dataset: Dataset): ValidationResult & { rows: Row[] } {
  const { spec } = dataset;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (dataset.rows.length === 0) errors.push(`${spec.id}: no hay filas.`);

  const seen = new Map<string, string>();
  const rows: Row[] = [];
  let exactDuplicates = 0;
  let conflictingDuplicates = 0;
  for (const row of dataset.rows) {
    const key = keyOf(row, spec.key);
    const serialized = JSON.stringify(row);
    const previous = seen.get(key);
    if (previous === undefined) {
      seen.set(key, serialized);
      rows.push(row);
    } else if (previous === serialized) {
      exactDuplicates++;
    } else {
      conflictingDuplicates++;
      rows.push(row);
    }
  }
  if (exactDuplicates > 0) warnings.push(`${spec.id}: se eliminaron ${exactDuplicates} filas duplicadas exactas.`);
  if (conflictingDuplicates > 0) {
    warnings.push(`${spec.id}: ${conflictingDuplicates} filas comparten clave con valores distintos (se conservan).`);
  }

  for (const column of spec.columns) {
    let filled = 0;
    let wrongType = 0;
    for (const row of rows) {
      const value = row[column.name];
      if (value === null || value === undefined) continue;
      filled++;
      const numeric = column.type === 'integer' || column.type === 'number';
      if (numeric && typeof value !== 'number') wrongType++;
      if (column.type === 'integer' && typeof value === 'number' && !Number.isInteger(value)) wrongType++;
      if (column.type === 'period' && !/^\d{4}-\d{2}$/.test(String(value))) wrongType++;
    }
    if (wrongType > 0) errors.push(`${spec.id}.${column.name}: ${wrongType} valores no son de tipo ${column.type}.`);
    if (rows.length > 0 && filled === 0) warnings.push(`${spec.id}.${column.name}: columna vacía.`);
  }

  return { errors, warnings, rows };
}
