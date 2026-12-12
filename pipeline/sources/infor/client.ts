/**
 * Cliente para "Datos en Línea" del Instituto Forestal (INFOR), wef.infor.cl.
 *
 * El portal no publica una API documentada. Cada consulta es un formulario
 * cuyas opciones (años, regiones, productos...) vienen en el HTML como
 * listas anidadas `<li id="...">`, y el botón "Consultar" envía un POST a
 * `?view=<vista>&format=json` con las claves seleccionadas separadas por coma.
 * Este módulo reproduce ese mismo flujo.
 */

import { getJson, getText } from '../../lib/http.ts';
import { cleanText } from '../../lib/text.ts';

export const INFOR_BASE_URL = 'https://wef.infor.cl/index.php/consultas-en-linea';

export type InforView = 'consultas_aserrios' | 'consultas_precios' | 'consultas_exportaciones';

export interface OptionNode {
  key: string;
  label: string;
  isGroup: boolean;
  /** Clave del grupo que contiene a esta opción (null si es de primer nivel). */
  parent: string | null;
}

/** Opciones de cada campo del formulario, indexadas por el nombre del campo (p. ej. "vanos"). */
export type FormOptions = Map<string, OptionNode[]>;

/** Nodos "Todos/Todas" (R0, S0, M0, P0...). */
export const isAllNode = (key: string) => /^[A-Z]0$/.test(key);

export function viewUrl(view: InforView): string {
  return `${INFOR_BASE_URL}?view=${view}`;
}

/**
 * Extrae las opciones de cada árbol del formulario. El HTML del portal no
 * cierra todas las etiquetas `<li>`, así que en lugar de un parser DOM se
 * recorre secuencialmente: cada opción pertenece al último grupo visto.
 */
export function parseFormOptions(html: string): FormOptions {
  const result: FormOptions = new Map();
  const blocks = [...html.matchAll(/data-input="(v[a-z]+)"/g)];

  blocks.forEach((match, index) => {
    const field = match[1]!;
    const start = match.index!;
    const end = blocks[index + 1]?.index ?? html.indexOf('id="laconsulta"', start);
    const block = html.slice(start, end > start ? end : undefined);

    const nodes: OptionNode[] = [];
    let currentGroup: string | null = null;
    for (const li of block.matchAll(/<li\b([^>]*)>([^<]*)/g)) {
      const attrs = li[1] ?? '';
      const key = /\bid="([^"]*)"/.exec(attrs)?.[1]?.trim();
      if (!key) continue;
      const isGroup = /class="[^"]*folder/.test(attrs);
      if (isAllNode(key)) {
        nodes.push({ key, label: cleanText(li[2]), isGroup: false, parent: null });
        continue;
      }
      nodes.push({ key, label: cleanText(li[2]), isGroup, parent: isGroup ? null : currentGroup });
      if (isGroup) currentGroup = key;
    }
    result.set(field, nodes);
  });

  return result;
}

export async function fetchFormOptions(view: InforView): Promise<FormOptions> {
  const options = parseFormOptions(await getText(viewUrl(view)));
  if (options.size === 0) {
    throw new Error(`No se encontraron opciones en el formulario de INFOR (${view}). ¿Cambió el portal?`);
  }
  return options;
}

export function getOptions(options: FormOptions, field: string): OptionNode[] {
  const nodes = options.get(field);
  if (!nodes || nodes.length === 0) {
    throw new Error(`El formulario de INFOR no tiene el campo "${field}". ¿Cambió el portal?`);
  }
  return nodes;
}

/** Devuelve las claves de los grupos indicados junto con todas sus opciones hijas. */
export function withChildren(nodes: OptionNode[], groupKeys: string[]): string[] {
  const groups = new Set(groupKeys);
  return nodes.filter((n) => groups.has(n.key) || (n.parent !== null && groups.has(n.parent))).map((n) => n.key);
}

interface InforResponse {
  success: boolean;
  message: string | null;
  data: Record<string, unknown>[] | null;
}

/** Ejecuta una consulta y devuelve las filas crudas tal como las entrega INFOR. */
export async function query(view: InforView, params: Record<string, string>): Promise<Record<string, unknown>[]> {
  const response = await getJson<InforResponse>(`${viewUrl(view)}&format=json`, { form: params });
  if (!response || response.success !== true) {
    throw new Error(`INFOR respondió con error en ${view}: ${response?.message ?? 'respuesta inesperada'}`);
  }
  return Array.isArray(response.data) ? response.data : [];
}
