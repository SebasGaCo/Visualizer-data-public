import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeEstructura, normalizeTipo, parseRango } from '../sources/infor/aserrio.ts';
import { parseFormOptions, withChildren } from '../sources/infor/client.ts';
import { normalizeExportacion } from '../sources/infor/exportaciones.ts';
import { normalizePrecio } from '../sources/infor/precios.ts';
import type { FetchContext } from '../types.ts';

const ctx: FetchContext = { log: () => {}, warn: () => {} };

// Fragmento con la misma estructura (y las mismas etiquetas sin cerrar) que el portal.
const FORM_HTML = `
<form id="formconsulta">
  <div class="arbol" data-input="vanos"><ul>
    <li class="folder" id="G2025">2025<ul><li id="2025;3">Marzo<li id="2025;6">Junio</ul>
    <li class="folder" id="G2024">2024<ul><li id="2024;12">Diciembre</ul>
  </ul></div>
  <div class="arbol" data-input="vregiones"><ul>
    <li class="folder"  id="R0">Todas las Regiones
      <li id="G8" class="folder">de B&iacute;o B&iacute;o<ul><li id="8;3">Arauco</ul>
      <li id="G16" class="folder">del &Ntilde;uble
  </ul></div>
</form>
<div id="laconsulta"></div>`;

describe('parseFormOptions', () => {
  const options = parseFormOptions(FORM_HTML);

  it('lee cada campo del formulario', () => {
    assert.deepEqual([...options.keys()], ['vanos', 'vregiones']);
  });

  it('asigna cada opción a su grupo aunque el HTML no cierre las etiquetas', () => {
    const years = options.get('vanos')!;
    assert.deepEqual(
      years.map((n) => [n.key, n.parent]),
      [
        ['G2025', null],
        ['2025;3', 'G2025'],
        ['2025;6', 'G2025'],
        ['G2024', null],
        ['2024;12', 'G2024'],
      ],
    );
    assert.deepEqual(withChildren(years, ['G2025']), ['G2025', '2025;3', '2025;6']);
  });

  it('trata "Todas las regiones" como nodo especial y decodifica etiquetas', () => {
    const regions = options.get('vregiones')!;
    assert.equal(regions[0]?.key, 'R0');
    assert.equal(regions[0]?.isGroup, false);
    assert.equal(regions.find((n) => n.key === 'G8')?.label, 'de Bío Bío');
    assert.equal(regions.find((n) => n.key === '8;3')?.parent, 'G8');
  });
});

describe('aserrío', () => {
  it('interpreta los rangos de producción', () => {
    assert.deepEqual(parseRango('Sin Producción'), { etiqueta: 'Sin Producción', min: 0, max: 0, tamano: 'sin_produccion' });
    assert.deepEqual(parseRango('Menor a 1.000'), { etiqueta: 'Menor a 1.000', min: 0, max: 1000, tamano: 'pequeno' });
    assert.deepEqual(parseRango('10.001 - 20.000'), { etiqueta: '10.001 - 20.000', min: 10001, max: 20000, tamano: 'mediano' });
    assert.deepEqual(parseRango('Mayor a 300.000'), { etiqueta: 'Mayor a 300.000', min: 300000, max: null, tamano: 'grande' });
  });

  it('normaliza el tipo de aserradero', () => {
    assert.equal(normalizeTipo('M&oacute;vil portatil'), 'movil_portatil');
    assert.equal(normalizeTipo('Móvil Tradicional'), 'movil_tradicional');
    assert.equal(normalizeTipo('Permanente'), 'permanente');
    assert.equal(normalizeTipo('Otro'), null);
  });

  it('normaliza una fila cruda del portal', () => {
    const row = normalizeEstructura(
      {
        ANO: 2023,
        REGION: '&Ntilde;uble',
        TIPO_MOVILIDAD: 'M&oacute;vil portatil',
        NESTRATO_SALIDA: 'Menor a 1.000',
        PRODUCCION_TOTAL: '3461',
        VOLUMEN_TOTAL: '6293',
        CAPACIDAD_INSTALADA_TEORICA: '16024.50',
        OCUPACION_TOTAL: '38',
        NRO_ASERRADEROST: '15',
        NRO_ASERRADEROSP: '0',
      },
      ctx,
      new Set(),
    );
    assert.deepEqual(row, {
      anio: 2023,
      region_codigo: '16',
      region: 'Ñuble',
      tipo_aserradero: 'movil_portatil',
      rango_produccion: 'Menor a 1.000',
      rango_min_m3: 0,
      rango_max_m3: 1000,
      tamano: 'pequeno',
      produccion_m3: 3461,
      consumo_trozos_m3: 6293,
      capacidad_instalada_m3: 16024.5,
      empleo_personas: 38,
      aserraderos_trabajando: 15,
      aserraderos_paralizados: 0,
    });
  });
});

describe('precios', () => {
  it('normaliza una fila cruda del portal', () => {
    const row = normalizePrecio(
      {
        REGION: 'B&iacute;o B&iacute;o',
        ano: 2025,
        mes: '03',
        nombre_provincia: 'Arauco',
        titulo: 'Madera en trozos',
        subtitulo: 'Trozos para aserrar',
        grupo_especie: 'Pino  radiata',
        nombre_especie: 'Pino radiata',
        especificacion: null,
        nombre_plaza: 'Puesto planta comprador',
        unidad: '$/m3',
        precio: '47718',
        preciomaximo: '53436',
      },
      ctx,
      new Set(),
    );
    assert.equal(row.periodo, '2025-03');
    assert.equal(row.region_codigo, '08');
    assert.equal(row.grupo_especie, 'Pino radiata');
    assert.equal(row.especificacion, null);
    assert.equal(row.precio_clp, 47718);
    assert.equal(row.precio_max_clp, 53436);
  });
});

describe('exportaciones', () => {
  it('normaliza una fila y calcula el precio FOB unitario', () => {
    const row = normalizeExportacion({
      ano: 2025,
      trimestre: 'I',
      mes: '01',
      nombre_grupo: 'Madera Aserrada',
      nombre_producto: 'Madera Aserrada Tablones',
      unidad: '  (m3)  ',
      grupo_especie: 'Pino  radiata',
      nombre_especie: 'Pino Radiata',
      nombre_pais: 'República Dominicana',
      valor_fob: '147070',
      volumen: '552.9100',
    });
    assert.deepEqual(row, {
      periodo: '2025-01',
      anio: 2025,
      mes: 1,
      trimestre: 1,
      grupo_producto: 'Madera aserrada',
      producto: 'Madera aserrada tablones',
      grupo_especie: 'Pino radiata',
      especie: 'Pino radiata',
      pais_destino: 'República Dominicana',
      unidad: 'm3',
      volumen: 552.91,
      valor_fob_usd: 147070,
      precio_fob_usd: 265.99,
    });
  });

  it('no divide por cero si el volumen es 0', () => {
    const row = normalizeExportacion({ ano: 2025, mes: '02', volumen: '0', valor_fob: '10' });
    assert.equal(row.precio_fob_usd, null);
    assert.equal(row.trimestre, 1);
  });
});
