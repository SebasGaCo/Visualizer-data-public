// Genera una página por empresa (dist/empresa/<nombre>.html) a partir de la
// página compilada. Es la misma aplicación, pero con título y descripción
// propios, para que al compartir el enlace en WhatsApp, LinkedIn u otras apps
// la vista previa muestre la empresa. Las fichas no se indexan en buscadores.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { enumerar, nombreBase, rutaFicha } from '../src/lib/empresas.ts';
import type { DirectorioData } from '../src/lib/types.ts';

const SITIO = 'https://aserrio.docadunelabs.cl';
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(raiz, 'dist');
const plantilla = readFileSync(join(dist, 'index.html'), 'utf8');
const dir: DirectorioData = JSON.parse(readFileSync(join(dist, 'data', 'directorio.json'), 'utf8'));

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rango = (r: string) => r.replace(/^Menor a/i, 'menos de').replace(/^Mayor a/i, 'más de').replace(' - ', ' a ');
const orden = (codigo: string) => dir.regiones.findIndex((r) => r.codigo === codigo);
const nombreRegion = (codigo: string) => dir.regiones.find((r) => r.codigo === codigo)?.nombre ?? codigo;

const porEmpresa = new Map<string, DirectorioData['empresas']>();
for (const fila of dir.empresas) {
  const e = nombreBase(fila[0]);
  porEmpresa.set(e, [...(porEmpresa.get(e) ?? []), fila]);
}

/** Reemplaza un fragmento que debe existir en la plantilla. */
function cambiar(html: string, antes: RegExp, despues: string): string {
  if (!antes.test(html)) throw new Error(`No se encontró ${antes} en index.html`);
  return html.replace(antes, despues);
}

let n = 0;
for (const [empresa, plantas] of porEmpresa) {
  const regiones = [...new Set([...plantas].sort((a, b) => orden(a[1]) - orden(b[1])).map((p) => nombreRegion(p[1])))];
  const mayor = Math.max(...plantas.map((p) => p[4]));
  const otras = dir.procesos[empresa]?.length ?? 0;
  const titulo = `${empresa}: ficha de empresa | Aserrío Chile`;
  const descripcion =
    `${plantas.length === 1 ? 'Un aserradero' : `${plantas.length} aserraderos`} en ${enumerar(regiones)}` +
    `${otras ? ` y ${otras === 1 ? 'otra planta' : `${otras} plantas`} de otros procesos` : ''}. ` +
    `${plantas.length === 1 ? 'Produce' : 'El mayor produce'} ${rango(dir.rangos[mayor] ?? '')} m³ al año. ` +
    `Datos públicos del directorio de INFOR ${dir.anio}.`;
  const url = SITIO + rutaFicha(empresa);

  let html = plantilla;
  html = cambiar(html, /<title>[^<]*<\/title>/, `<title>${escapar(titulo)}</title>`);
  html = cambiar(html, /(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${escapar(descripcion)}$2`);
  html = cambiar(html, /(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`);
  html = cambiar(html, /(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`);
  html = cambiar(
    html,
    /(<meta property="og:title" content=")[^"]*(" \/>)/,
    `$1${escapar(titulo)}$2\n    <meta property="og:description" content="${escapar(descripcion)}" />\n    <meta name="robots" content="noindex" />`,
  );

  const archivo = join(dist, `${rutaFicha(empresa).slice(1)}.html`);
  mkdirSync(dirname(archivo), { recursive: true });
  writeFileSync(archivo, html);
  n++;
}
console.log(`fichas: ${n} páginas en dist/empresa/`);
