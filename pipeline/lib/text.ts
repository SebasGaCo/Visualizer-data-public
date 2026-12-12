/**
 * Utilidades de limpieza de texto y números para datos que llegan
 * con entidades HTML, espacios irregulares y números como texto.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
  ntilde: 'ñ', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü', ordm: 'º', ordf: 'ª', deg: '°',
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1]?.toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

/** Decodifica entidades, quita etiquetas HTML y colapsa espacios. */
export function cleanText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return decodeEntities(String(value).replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Convierte texto en MAYÚSCULAS a formato oración ("ALAMO" → "Alamo"); deja intacto el resto. */
export function fixUpperCase(value: string): string {
  if (value.length > 1 && value === value.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(value)) {
    const lower = value.toLocaleLowerCase('es-CL');
    return lower.charAt(0).toLocaleUpperCase('es-CL') + lower.slice(1);
  }
  return value;
}

/** Nombre legible: limpia y corrige mayúsculas. Devuelve null si queda vacío. */
export function cleanName(value: unknown): string | null {
  const text = fixUpperCase(cleanText(value));
  return text === '' ? null : text;
}

/**
 * Nombre en formato oración ("Pino Radiata" → "Pino radiata"). Útil para
 * especies y grupos, que la fuente escribe con mayúsculas inconsistentes.
 */
export function sentenceCase(value: unknown): string | null {
  const text = cleanText(value);
  if (text === '') return null;
  const lower = text.toLocaleLowerCase('es-CL');
  return lower.charAt(0).toLocaleUpperCase('es-CL') + lower.slice(1);
}

/**
 * Convierte un número que llega como texto ("16024.50", " 8.8500 ") a number.
 * Devuelve null si está vacío o no es numérico.
 */
export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const text = String(value).trim();
  if (text === '') return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

/** Redondea a un número fijo de decimales evitando artefactos de coma flotante. */
export function round(value: number | null, decimals = 2): number | null {
  if (value === null) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Identificador estable en minúsculas y sin tildes: "Bío Bío" → "bio-bio". */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Formatea año y mes como periodo ISO "AAAA-MM". */
export function toPeriod(year: number, month: number | string): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}
