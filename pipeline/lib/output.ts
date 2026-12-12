/**
 * Escritura de los conjuntos de datos normalizados en CSV y JSON, más un
 * catálogo (`catalog.json`) con metadatos de cada conjunto.
 */

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CellValue, ColumnSpec, Dataset, DatasetSpec, Row } from '../types.ts';

export interface CatalogEntry {
  id: string;
  title: string;
  description: string;
  source: DatasetSpec['source'];
  frequency: DatasetSpec['frequency'];
  files: { csv: string; json: string };
  rows: number;
  coverage: { desde: string | null; hasta: string | null };
  columns: ColumnSpec[];
  /** Huella del contenido: cambia solo si cambian los datos. */
  hash: string;
  /** Fecha (ISO) de la última vez que cambió el contenido. */
  updated: string;
}

export interface Catalog {
  name: string;
  description: string;
  datasets: CatalogEntry[];
}

function csvCell(value: CellValue): string {
  if (value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(columns: ColumnSpec[], rows: Row[]): string {
  const header = columns.map((c) => csvCell(c.name)).join(',');
  const lines = rows.map((row) => columns.map((c) => csvCell(row[c.name] ?? null)).join(','));
  // BOM para que Excel reconozca UTF-8 (tildes y eñes).
  return '﻿' + [header, ...lines].join('\n') + '\n';
}

function compareCells(a: CellValue, b: CellValue): number {
  if (a === b) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'es');
}

/** Ordena filas por las columnas clave para que la salida sea determinista. */
export function sortRows(rows: Row[], key: string[]): Row[] {
  return [...rows].sort((a, b) => {
    for (const column of key) {
      const diff = compareCells(a[column] ?? null, b[column] ?? null);
      if (diff !== 0) return diff;
    }
    return 0;
  });
}

/** Proyecta cada fila a las columnas declaradas, en su orden. */
function project(columns: ColumnSpec[], rows: Row[]): Row[] {
  return rows.map((row) => Object.fromEntries(columns.map((c) => [c.name, row[c.name] ?? null])));
}

function coverage(rows: Row[]): CatalogEntry['coverage'] {
  const values = rows
    .map((r) => (r.periodo ?? r.anio ?? null) as CellValue)
    .filter((v): v is string | number => v !== null)
    .map(String)
    .sort();
  return { desde: values[0] ?? null, hasta: values.at(-1) ?? null };
}

/**
 * Formato JSON columnar: `{ "columns": [...], "rows": [[...], ...] }`.
 * Evita repetir los nombres de columna en cada fila (menos de la mitad del
 * tamaño) y escribe una fila por línea para que git muestre diferencias
 * pequeñas en cada actualización.
 */
export function toColumnarJson(columns: ColumnSpec[], rows: Row[]): string {
  const names = columns.map((c) => c.name);
  const lines = rows.map((row) => JSON.stringify(names.map((n) => row[n] ?? null)));
  return `{"columns":${JSON.stringify(names)},"rows":[\n${lines.join(',\n')}\n]}\n`;
}

export interface ColumnarJson {
  columns: string[];
  rows: CellValue[][];
}

/** Convierte el formato columnar a una lista de objetos. */
export function fromColumnarJson(data: ColumnarJson): Row[] {
  return data.rows.map((values) => Object.fromEntries(data.columns.map((name, i) => [name, values[i] ?? null])));
}

export async function readExistingRows(dir: string, id: string): Promise<Row[]> {
  const file = join(dir, `${id}.json`);
  if (!existsSync(file)) return [];
  const data = JSON.parse(await readFile(file, 'utf8')) as ColumnarJson | Row[];
  return Array.isArray(data) ? data : fromColumnarJson(data);
}

export async function readCatalog(dir: string): Promise<Catalog | null> {
  const file = join(dir, 'catalog.json');
  if (!existsSync(file)) return null;
  return JSON.parse(await readFile(file, 'utf8')) as Catalog;
}

/**
 * Escribe un conjunto de datos y devuelve su entrada de catálogo.
 * La fecha `updated` solo cambia cuando cambia el contenido, así una
 * ejecución sin datos nuevos no genera diferencias en el repositorio.
 */
export async function writeDataset(dir: string, dataset: Dataset, previous?: CatalogEntry): Promise<CatalogEntry> {
  const { spec } = dataset;
  const rows = project(spec.columns, sortRows(dataset.rows, spec.key));
  const json = toColumnarJson(spec.columns, rows);
  const hash = createHash('sha256').update(json).digest('hex').slice(0, 16);

  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${spec.id}.json`), json, 'utf8');
  await writeFile(join(dir, `${spec.id}.csv`), toCsv(spec.columns, rows), 'utf8');

  return {
    id: spec.id,
    title: spec.title,
    description: spec.description,
    source: spec.source,
    frequency: spec.frequency,
    files: { csv: `${spec.id}.csv`, json: `${spec.id}.json` },
    rows: rows.length,
    coverage: coverage(rows),
    columns: spec.columns,
    hash,
    updated: previous && previous.hash === hash ? previous.updated : new Date().toISOString(),
  };
}

export async function writeCatalog(dir: string, catalog: Catalog): Promise<void> {
  await writeFile(join(dir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');
}
