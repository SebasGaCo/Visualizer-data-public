/**
 * Lector mínimo de archivos Excel (.xlsx) sin dependencias externas.
 *
 * Un .xlsx es un ZIP con XML adentro. Este módulo lee el directorio central
 * del ZIP, descomprime las entradas necesarias con zlib y devuelve la primera
 * hoja como una matriz de textos. Solo cubre lo que necesitan las fuentes del
 * pipeline: celdas de texto compartido, texto en línea y números.
 */

import { inflateRawSync } from 'node:zlib';
import { decodeEntities } from './text.ts';

/** Devuelve el contenido descomprimido de cada archivo del ZIP. */
export function unzip(buffer: Buffer): Map<string, Buffer> {
  // Fin del directorio central: firma 0x06054b50, buscada desde el final.
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('El archivo no es un ZIP válido.');

  const entries = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const files = new Map<string, Buffer>();

  for (let n = 0; n < entries; n++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('Directorio central del ZIP dañado.');
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);

    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const data = buffer.subarray(start, start + compressedSize);

    if (method === 0) files.set(name, data);
    else if (method === 8) files.set(name, inflateRawSync(data));
    else throw new Error(`Método de compresión ZIP no soportado (${method}) en ${name}.`);

    offset += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

/** Une los fragmentos <t> de un nodo (texto con formato mixto). */
function joinText(xml: string): string {
  return [...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeEntities(m[1] ?? '')).join('');
}

/** Índice de columna a partir de la referencia de celda ("C12" → 2). */
function columnIndex(reference: string): number {
  const letters = reference.replace(/\d+/g, '');
  let index = 0;
  for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64);
  return index - 1;
}

/** Lee la primera hoja de un .xlsx como filas de texto (celdas vacías como ''). */
export function readFirstSheet(buffer: Buffer): string[][] {
  const files = unzip(buffer);
  const sharedXml = files.get('xl/sharedStrings.xml')?.toString('utf8') ?? '';
  const shared = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => joinText(m[1] ?? ''));

  const sheetName = [...files.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  if (!sheetName) throw new Error('El Excel no tiene hojas.');
  const sheetXml = files.get(sheetName)!.toString('utf8');

  const rows: string[][] = [];
  for (const rowMatch of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cell of (rowMatch[1] ?? '').matchAll(/<c\s+r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attributes = cell[2] ?? '';
      const body = cell[3] ?? '';
      const raw = body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? '';
      let value: string;
      if (/t="s"/.test(attributes)) value = shared[Number(raw)] ?? '';
      else if (/t="inlineStr"/.test(attributes)) value = joinText(body);
      else value = decodeEntities(raw);
      row[columnIndex(cell[1]!)] = value.trim();
    }
    rows.push(Array.from(row, (v) => v ?? ''));
  }
  return rows;
}
