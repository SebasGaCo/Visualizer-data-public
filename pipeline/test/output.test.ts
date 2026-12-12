import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fromColumnarJson, sortRows, toColumnarJson, toCsv } from '../lib/output.ts';
import { validateDataset } from '../lib/validate.ts';
import { monthlyAverage } from '../sources/mindicador.ts';
import type { ColumnSpec, DatasetSpec } from '../types.ts';

const columns: ColumnSpec[] = [
  { name: 'anio', type: 'integer', description: '' },
  { name: 'nombre', type: 'string', description: '' },
  { name: 'valor', type: 'number', description: '' },
];

describe('salida', () => {
  it('escribe CSV con BOM y comillas donde hace falta', () => {
    const csv = toCsv(columns, [{ anio: 2025, nombre: 'Tablas, "secas"', valor: null }]);
    assert.equal(csv, '﻿anio,nombre,valor\n2025,"Tablas, ""secas""",\n');
  });

  it('el JSON columnar ida y vuelta conserva las filas', () => {
    const rows = [
      { anio: 2024, nombre: 'Ñuble', valor: 1.5 },
      { anio: 2025, nombre: null, valor: 2 },
    ];
    const json = toColumnarJson(columns, rows);
    assert.equal(json.split('\n').length, 5, 'una fila por línea');
    assert.deepEqual(fromColumnarJson(JSON.parse(json)), rows);
  });

  it('ordena de forma determinista por la clave', () => {
    const sorted = sortRows(
      [
        { anio: 2025, nombre: 'b' },
        { anio: 2024, nombre: 'z' },
        { anio: 2025, nombre: 'a' },
      ],
      ['anio', 'nombre'],
    );
    assert.deepEqual(sorted.map((r) => `${r.anio}${r.nombre}`), ['2024z', '2025a', '2025b']);
  });
});

describe('validación', () => {
  const spec: DatasetSpec = {
    id: 'prueba',
    title: '',
    description: '',
    source: { name: '', url: '' },
    frequency: 'anual',
    columns,
    key: ['anio', 'nombre'],
  };

  it('elimina duplicados exactos y avisa de los conflictivos', () => {
    const result = validateDataset({
      spec,
      rows: [
        { anio: 2025, nombre: 'a', valor: 1 },
        { anio: 2025, nombre: 'a', valor: 1 },
        { anio: 2025, nombre: 'a', valor: 2 },
      ],
    });
    assert.equal(result.rows.length, 2);
    assert.equal(result.errors.length, 0);
    assert.equal(result.warnings.length, 2);
  });

  it('detecta tipos incorrectos', () => {
    const result = validateDataset({ spec, rows: [{ anio: 2025.5, nombre: 'a', valor: '3' }] });
    assert.equal(result.errors.length, 2);
  });

  it('falla si no hay filas', () => {
    assert.equal(validateDataset({ spec, rows: [] }).errors.length, 1);
  });
});

describe('mindicador', () => {
  it('promedia la serie diaria por mes', () => {
    const avg = monthlyAverage([
      { fecha: '2024-01-02T03:00:00.000Z', valor: 900 },
      { fecha: '2024-01-03T03:00:00.000Z', valor: 910 },
      { fecha: '2024-02-01T03:00:00.000Z', valor: 950 },
    ]);
    assert.deepEqual([...avg], [
      ['2024-01', 905],
      ['2024-02', 950],
    ]);
  });
});
