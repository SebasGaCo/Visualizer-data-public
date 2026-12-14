// Nombres, enlaces y búsqueda de empresas del directorio. Sin dependencias de
// React: lo usan tanto el sitio como el script que genera las páginas de
// vista previa de cada ficha.

export const PREFIJO_FICHA = '/empresa/';

/** Razón social sin el nombre de la planta: "CMPC Maderas SpA (Planta Mulchen)" → "CMPC Maderas SpA". */
export const nombreBase = (razon: string) => razon.replace(/\s*\([^)]*\)\s*$/, '').trim();

/** Identificador de la empresa para el enlace: "Aserraderos JCE S.A." → "aserraderos-jce-s-a". */
export const slugEmpresa = (nombre: string) =>
  nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const rutaFicha = (empresa: string) => PREFIJO_FICHA + slugEmpresa(empresa);

/** ["A", "B", "C"] → "A, B y C". */
export const enumerar = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

/**
 * Texto que la dirección pide buscar, o null si es la portada:
 * "/empresa/maderas-arauco-s-a", "/maderas-arauco" o el enlace antiguo "#empresa/maderas-arauco-s-a".
 */
export function textoDeRuta(pathname: string, hash: string): string | null {
  const h = decodeURIComponent(hash);
  if (h.startsWith('#empresa/')) return h.slice('#empresa/'.length);
  const p = decodeURIComponent(pathname).replace(/\/+$/, '');
  if (p.startsWith(PREFIJO_FICHA)) return p.slice(PREFIJO_FICHA.length) || null;
  // Una sola palabra en la raíz que no sea un archivo: se trata como búsqueda.
  const raiz = p.match(/^\/([^/.]+)$/);
  return raiz ? raiz[1]! : null;
}

// Palabras que no distinguen a una empresa de otra.
const GENERICAS = new Set(['s', 'a', 'sa', 'spa', 'ltda', 'limitada', 'cia', 'y', 'de', 'del', 'la', 'las', 'los', 'el', 'e', 'i', 'r', 'l', 'eirl', 'soc', 'sociedad', 'planta']);
const palabras = (slug: string) => slug.split('-').filter((p) => p && !GENERICAS.has(p));

/**
 * Busca la empresa que pide un texto escrito a mano. Primero por enlace exacto; si no,
 * las empresas que contienen todas las palabras buscadas (o palabras que empiezan con ellas).
 */
export function buscarEmpresa(texto: string, empresas: string[]): { empresa: string | null; candidatas: string[] } {
  const slug = slugEmpresa(texto);
  const exacta = empresas.find((e) => slugEmpresa(e) === slug);
  if (exacta) return { empresa: exacta, candidatas: [exacta] };
  const buscadas = palabras(slug);
  if (buscadas.length === 0) return { empresa: null, candidatas: [] };
  const candidatas = empresas.filter((e) => {
    const propias = palabras(slugEmpresa(e));
    return buscadas.every((b) => propias.some((p) => p.startsWith(b)));
  });
  return { empresa: candidatas.length === 1 ? candidatas[0]! : null, candidatas };
}

/** Texto legible para el buscador del directorio: "maderas-arauco" → "maderas arauco". */
export const textoLegible = (texto: string) => texto.replace(/[-_+]+/g, ' ').trim();
