import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { describe, it } from 'node:test';
import { esSociedad, nombreBase, parseRango } from '../sources/infor/directorio.ts';
import { readFirstSheet } from '../lib/xlsx.ts';

describe('directorio', () => {
  it('reconoce formas societarias', () => {
    for (const nombre of ['Green Wood SpA', 'Dimasa S.A.', 'Forestal Alianza Ltda.', 'Julio Pacheco Pino Mad. EIRL', 'Soc. Forestal Yáñez y Clavijo', 'Forestal Lotito y Cía. Ltda.', 'Maderas S.p.A.']) {
      assert.equal(esSociedad(nombre), true, nombre);
    }
  });

  it('trata como persona natural lo que no declara forma societaria', () => {
    for (const nombre of ['Ricardo Riveros Romero', 'Aserradero Luis Jiménez', 'Forestal Guayacán', 'Sandra Pérez']) {
      assert.equal(esSociedad(nombre), false, nombre);
    }
  });

  it('convierte rangos de producción', () => {
    assert.deepEqual(parseRango('1.001 - 3.000'), { min: 1001, max: 3000 });
    assert.deepEqual(parseRango('Menor a 1.000'), { min: 0, max: 1000 });
    assert.deepEqual(parseRango('Mayor a 300.000'), { min: 300001, max: null });
  });
});

/** Arma un ZIP mínimo (un archivo por entrada, comprimido con deflate). */
function zip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = deflateRawSync(Buffer.from(content));
    const nameBuf = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(content.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(content.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, end]);
}

describe('xlsx', () => {
  it('lee texto compartido, texto en línea, números y celdas vacías', () => {
    const buffer = zip({
      'xl/sharedStrings.xml': '<sst><si><t>REGIÓN</t></si><si><r><t>Bío</t></r><r><t>bío</t></r></si></sst>',
      'xl/worksheets/sheet1.xml':
        '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>M &amp; M</t></is></c></row>' +
        '<row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>42</v></c></row></sheetData></worksheet>',
    });
    assert.deepEqual(readFirstSheet(buffer), [
      ['REGIÓN', '', 'M & M'],
      ['Bíobío', '42'],
    ]);
  });
});

describe('nombreBase', () => {
  it('quita el nombre de la planta', () => {
  assert.equal(nombreBase('CMPC Maderas SpA (Planta Mulchen)'), 'CMPC Maderas SpA');
  assert.equal(nombreBase('Maderas Arauco S.A. (Planta Horcones I)'), 'Maderas Arauco S.A.');
  assert.equal(nombreBase('Aserraderos JCE S.A.'), 'Aserraderos JCE S.A.');
    assert.equal(nombreBase('  Forestal (Sur) Ltda.  '), 'Forestal (Sur) Ltda.');
  });
});
