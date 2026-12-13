/**
 * Catálogo de regiones de Chile con su código oficial (CUT) y nombre normalizado.
 * Permite unir datos de distintas fuentes aunque escriban la región de forma distinta
 * ("B&iacute;o B&iacute;o", "del Bío Bío", "Biobío"...).
 */

import { cleanText, slugify } from './text.ts';

export interface Region {
  /** Código Único Territorial de la región (dos dígitos). */
  codigo: string;
  nombre: string;
  /** Orden geográfico de norte a sur, útil para gráficos. */
  orden: number;
}

export const REGIONES: readonly Region[] = [
  { codigo: '15', nombre: 'Arica y Parinacota', orden: 1 },
  { codigo: '01', nombre: 'Tarapacá', orden: 2 },
  { codigo: '02', nombre: 'Antofagasta', orden: 3 },
  { codigo: '03', nombre: 'Atacama', orden: 4 },
  { codigo: '04', nombre: 'Coquimbo', orden: 5 },
  { codigo: '05', nombre: 'Valparaíso', orden: 6 },
  { codigo: '13', nombre: 'Metropolitana', orden: 7 },
  { codigo: '06', nombre: "O'Higgins", orden: 8 },
  { codigo: '07', nombre: 'Maule', orden: 9 },
  { codigo: '16', nombre: 'Ñuble', orden: 10 },
  { codigo: '08', nombre: 'Biobío', orden: 11 },
  { codigo: '09', nombre: 'La Araucanía', orden: 12 },
  { codigo: '14', nombre: 'Los Ríos', orden: 13 },
  { codigo: '10', nombre: 'Los Lagos', orden: 14 },
  { codigo: '11', nombre: 'Aysén', orden: 15 },
  { codigo: '12', nombre: 'Magallanes', orden: 16 },
];

/** Variantes de escritura (ya en formato slug) que no coinciden con el nombre oficial. */
const ALIASES: Record<string, string> = {
  'bio-bio': '08',
  'del-bio-bio': '08',
  'de-bio-bio': '08',
  'l-b-ohiggins': '06',
  'del-l-b-ohiggins': '06',
  'libertador-general-bernardo-ohiggins': '06',
  'libertador-bernardo-ohiggins': '06',
  'ohiggins': '06',
  'araucania': '09',
  'de-la-araucania': '09',
  'region-metropolitana': '13',
  'metropolitana-de-santiago': '13',
  'magallanes-y-antartica-chilena': '12',
  'magallanes-y-de-la-antartica': '12',
  'magallanes-y-de-la-antartica-chilena': '12',
  'aysen-del-general-carlos-ibanez-del-campo': '11',
};

const BY_SLUG = new Map<string, Region>();
for (const region of REGIONES) BY_SLUG.set(slugify(region.nombre), region);
for (const [alias, codigo] of Object.entries(ALIASES)) {
  const region = REGIONES.find((r) => r.codigo === codigo);
  if (region) BY_SLUG.set(alias, region);
}

/**
 * Busca la región a partir de un nombre en cualquier formato.
 * Devuelve undefined si no la reconoce (se registra como advertencia aguas arriba).
 */
export function findRegion(rawName: unknown): Region | undefined {
  const slug = slugify(cleanText(rawName));
  return BY_SLUG.get(slug) ?? BY_SLUG.get(slug.replace(/^(region-)?(de-la|del|de)-/, ''));
}
