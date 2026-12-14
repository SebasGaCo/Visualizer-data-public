/**
 * Punto de entrada del pipeline.
 *
 * Uso:
 *   node pipeline/run.ts                       # descarga completa
 *   node pipeline/run.ts --solo=precios        # solo algunos conectores (separados por coma)
 *   node pipeline/run.ts --desde=2024          # actualización incremental desde un año
 *   node pipeline/run.ts --salida=otra/carpeta # carpeta de salida (por defecto: data)
 */

import { parseArgs } from 'node:util';
import { CONNECTORS } from './connectors.ts';
import { type CatalogEntry, readCatalog, readExistingRows, writeCatalog, writeDataset } from './lib/output.ts';
import { validateDataset } from './lib/validate.ts';
import type { Dataset, FetchContext } from './types.ts';

const { values } = parseArgs({
  options: {
    solo: { type: 'string' },
    desde: { type: 'string' },
    salida: { type: 'string', default: 'data' },
  },
});

const outputDir = values.salida!;
const desde = values.desde ? Number(values.desde) : undefined;
if (desde !== undefined && !Number.isInteger(desde)) {
  console.error(`--desde debe ser un año, se recibió "${values.desde}"`);
  process.exit(2);
}

const requested = values.solo?.split(',').map((s) => s.trim()).filter(Boolean);
const unknown = requested?.filter((id) => !CONNECTORS.some((c) => c.id === id)) ?? [];
if (unknown.length > 0) {
  console.error(`Conectores desconocidos: ${unknown.join(', ')}. Disponibles: ${CONNECTORS.map((c) => c.id).join(', ')}`);
  process.exit(2);
}
const selected = requested ? CONNECTORS.filter((c) => requested.includes(c.id)) : CONNECTORS;

/** En modo incremental, conserva las filas de años anteriores a `desde` de la última ejecución. */
async function mergeWithExisting(dataset: Dataset): Promise<Dataset> {
  if (desde === undefined) return dataset;
  const existing = await readExistingRows(outputDir, dataset.spec.id);
  const kept = existing.filter((row) => typeof row.anio === 'number' && row.anio < desde);
  return { spec: dataset.spec, rows: [...kept, ...dataset.rows] };
}

const previousCatalog = await readCatalog(outputDir);
const entries = new Map<string, CatalogEntry>((previousCatalog?.datasets ?? []).map((d) => [d.id, d]));
let failed = false;
const started = Date.now();

for (const connector of selected) {
  console.log(`\n▶ ${connector.name}${desde ? ` (desde ${desde})` : ''}`);
  const context: FetchContext = {
    desde,
    log: (message) => console.log(message),
    warn: (message) => console.warn(`  ⚠ ${message}`),
  };

  let datasets: Dataset[];
  try {
    datasets = await connector.fetch(context);
  } catch (error) {
    failed = true;
    console.error(`  ✖ Error en ${connector.id}:`, error instanceof Error ? error.message : error);
    if (error instanceof Error && error.cause) console.error('    causa:', error.cause);
    continue;
  }

  for (const fetched of datasets) {
    const dataset = await mergeWithExisting(fetched);
    const { errors, warnings, rows } = validateDataset(dataset);
    warnings.forEach((w) => console.warn(`  ⚠ ${w}`));
    if (errors.length > 0) {
      failed = true;
      errors.forEach((e) => console.error(`  ✖ ${e}`));
      console.error(`  ✖ No se escribió ${dataset.spec.id} por errores de validación.`);
      continue;
    }
    const entry = await writeDataset(outputDir, { spec: dataset.spec, rows }, entries.get(dataset.spec.id));
    entries.set(entry.id, entry);
    console.log(`  ✔ ${entry.id}: ${entry.rows} filas (${entry.coverage.desde} → ${entry.coverage.hasta})`);
  }
}

// Ordena el catálogo según el orden de los conectores y sus conjuntos.
const order = ['aserrio_estructura', 'aserrio_especies', 'precios', 'exportaciones', 'directorio_aserraderos', 'directorio_resumen',
    'directorio_otras_industrias', 'certificaciones_fsc', 'indicadores'];
const datasets = [...entries.values()].sort(
  (a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99) || a.id.localeCompare(b.id),
);

await writeCatalog(outputDir, {
  name: 'Datos abiertos del sector aserrío en Chile',
  description:
    'Conjuntos de datos normalizados a partir de fuentes públicas (INFOR y mindicador.cl), listos para análisis y visualización.',
  datasets,
});

console.log(`\n${failed ? '✖ Terminó con errores' : '✔ Listo'} en ${((Date.now() - started) / 1000).toFixed(0)} s. Salida: ${outputDir}/`);
process.exit(failed ? 1 : 0);
