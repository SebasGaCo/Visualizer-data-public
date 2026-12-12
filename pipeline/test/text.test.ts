import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findRegion } from '../lib/regions.ts';
import { cleanText, decodeEntities, sentenceCase, slugify, toNumber, toPeriod } from '../lib/text.ts';

describe('text', () => {
  it('decodifica entidades HTML con nombre y numéricas', () => {
    assert.equal(decodeEntities('B&iacute;o B&iacute;o'), 'Bío Bío');
    assert.equal(decodeEntities('&Ntilde;uble &#241; &#xF1;'), 'Ñuble ñ ñ');
    assert.equal(decodeEntities('&desconocida;'), '&desconocida;');
  });

  it('limpia etiquetas y espacios', () => {
    assert.equal(cleanText('  Producci&oacute;n (m<sup>3</sup>)  '), 'Producción (m3)');
    assert.equal(cleanText('Pino  radiata'), 'Pino radiata');
    assert.equal(cleanText(null), '');
  });

  it('normaliza mayúsculas inconsistentes', () => {
    assert.equal(sentenceCase('Pino Radiata'), 'Pino radiata');
    assert.equal(sentenceCase('ALAMO'), 'Alamo');
    assert.equal(sentenceCase('  '), null);
  });

  it('convierte números en texto', () => {
    assert.equal(toNumber('16024.50'), 16024.5);
    assert.equal(toNumber(' 8.8500 '), 8.85);
    assert.equal(toNumber(''), null);
    assert.equal(toNumber('abc'), null);
    assert.equal(toNumber(null), null);
  });

  it('genera slugs y periodos', () => {
    assert.equal(slugify('L. B. OHiggins'), 'l-b-ohiggins');
    assert.equal(toPeriod(2025, 3), '2025-03');
    assert.equal(toPeriod(2025, '11'), '2025-11');
  });
});

describe('regions', () => {
  it('reconoce las variantes que usa INFOR', () => {
    assert.equal(findRegion('B&iacute;o B&iacute;o')?.codigo, '08');
    assert.equal(findRegion('del Bío Bío')?.codigo, '08');
    assert.equal(findRegion('&Ntilde;uble')?.codigo, '16');
    assert.equal(findRegion('L. B. OHiggins')?.codigo, '06');
    assert.equal(findRegion('de la Araucanía')?.codigo, '09');
    assert.equal(findRegion('Araucan&iacute;a')?.nombre, 'La Araucanía');
    assert.equal(findRegion('de Los Ríos')?.codigo, '14');
    assert.equal(findRegion('Metropolitana')?.codigo, '13');
  });

  it('devuelve undefined si no la reconoce', () => {
    assert.equal(findRegion('Atlántida'), undefined);
  });
});
