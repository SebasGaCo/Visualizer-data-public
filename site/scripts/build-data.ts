// Genera archivos JSON livianos para el navegador a partir de los conjuntos
// completos de /data. Se ejecuta antes de `vite` y de `vite build`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = join(root, 'data');
const outDir = join(root, 'site', 'public', 'data');

type Row = Record<string, string | number | null>;

function load(file: string): Row[] {
  const json = JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as {
    columns: string[];
    rows: (string | number | null)[][];
  };
  return json.rows.map((r) => Object.fromEntries(json.columns.map((c, i) => [c, r[i] ?? null])));
}

const num = (v: Row[string]): number => (typeof v === 'number' ? v : 0);

function write(name: string, value: unknown): void {
  writeFileSync(join(outDir, name), JSON.stringify(value));
}

mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------------------
// Producción por región
// ---------------------------------------------------------------------------
const REGIONES = [
  { codigo: '07', nombre: 'Maule' },
  { codigo: '16', nombre: 'Ñuble' },
  { codigo: '08', nombre: 'Biobío' },
  { codigo: '09', nombre: 'La Araucanía' },
  { codigo: '14', nombre: 'Los Ríos' },
  { codigo: '10', nombre: 'Los Lagos' },
];

interface Anual {
  anio: number;
  produccion: number;
  trozos: number;
  trabajando: number;
  paralizados: number;
  grandes: number;
  medianos: number;
  pequenos: number;
}

const estructura = load('aserrio_estructura.json');
const anios = [...new Set(estructura.map((r) => num(r.anio)))].sort((a, b) => a - b);

function acumular(rows: Row[]): Omit<Anual, 'anio'> {
  const a = { produccion: 0, trozos: 0, trabajando: 0, paralizados: 0, grandes: 0, medianos: 0, pequenos: 0 };
  for (const r of rows) {
    a.produccion += num(r.produccion_m3);
    a.trozos += num(r.consumo_trozos_m3);
    a.trabajando += num(r.aserraderos_trabajando);
    a.paralizados += num(r.aserraderos_paralizados);
    if (r.tamano === 'grande') a.grandes += num(r.aserraderos_trabajando);
    if (r.tamano === 'mediano') a.medianos += num(r.aserraderos_trabajando);
    if (r.tamano === 'pequeno') a.pequenos += num(r.aserraderos_trabajando);
  }
  return a;
}

const porAnio = new Map<number, Row[]>();
for (const r of estructura) {
  const lista = porAnio.get(num(r.anio)) ?? [];
  lista.push(r);
  porAnio.set(num(r.anio), lista);
}

const nacional = anios.map((anio) => ({ anio, ...acumular(porAnio.get(anio) ?? []) }));
const regiones = REGIONES.map(({ codigo, nombre }) => ({
  codigo,
  nombre,
  serie: anios
    .map((anio) => {
      const rows = (porAnio.get(anio) ?? []).filter((r) => r.region_codigo === codigo);
      return rows.length ? { anio, ...acumular(rows) } : null;
    })
    .filter((x): x is Anual => x !== null),
}));

write('produccion.json', { anios, nacional, regiones });

// ---------------------------------------------------------------------------
// Precios: promedio nacional por periodo, producto y grupo de especie
// ---------------------------------------------------------------------------
const PRODUCTOS = ['Trozos para aserrar', 'Madera aserrada', 'Madera dimensionada', 'Madera cepillada'];
const ESPECIES: { id: string; nombre: string; match: (r: Row) => boolean }[] = [
  { id: 'pino', nombre: 'Pino radiata', match: (r) => r.especie === 'Pino radiata' },
  { id: 'eucalipto', nombre: 'Eucalipto', match: (r) => r.grupo_especie === 'Eucalipto' },
  { id: 'nativas', nombre: 'Nativas', match: (r) => r.grupo_especie === 'Nativa' },
];

function mediana(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

const precios = load('precios.json').filter((r) => r.unidad === '$/m3' && typeof r.precio_clp === 'number');
const series: Record<string, [string, number][]> = {};
for (const producto of PRODUCTOS) {
  for (const especie of ESPECIES) {
    // Mediana por periodo: la fuente trae algunos valores con errores de
    // digitación (decenas de veces sobre el resto) que distorsionan un promedio.
    const acc = new Map<string, number[]>();
    for (const r of precios) {
      if (r.producto !== producto || !especie.match(r)) continue;
      const p = String(r.periodo);
      const lista = acc.get(p) ?? [];
      lista.push(num(r.precio_clp));
      acc.set(p, lista);
    }
    const serie = [...acc.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([p, v]): [string, number] => [p, Math.round(mediana(v))]);
    if (serie.length >= 8) series[`${producto}|${especie.id}`] = serie;
  }
}

const indicadores = load('indicadores.json');
const cambio: Record<string, [number | null, number | null]> = {};
for (const r of indicadores) {
  cambio[String(r.periodo)] = [
    typeof r.dolar_clp === 'number' ? r.dolar_clp : null,
    typeof r.uf_clp === 'number' ? r.uf_clp : null,
  ];
}

write('precios.json', {
  productos: PRODUCTOS,
  especies: ESPECIES.map(({ id, nombre }) => ({ id, nombre })),
  series,
  cambio,
});

// ---------------------------------------------------------------------------
// Exportaciones de madera aserrada
// ---------------------------------------------------------------------------
// Algunas filas declaran volúmenes con un valor FOB implausible para madera
// aserrada (menos de USD 20 por m³), señal de que la unidad no es realmente m³.
// Se excluyen; representan cerca del 0,4% del volumen histórico.
const FOB_MINIMO_M3 = 20;
const exportaciones = load('exportaciones.json').filter(
  (r) => r.grupo_producto === 'Madera aserrada' && !(num(r.volumen) > 0 && num(r.valor_fob_usd) / num(r.volumen) < FOB_MINIMO_M3),
);
const ultimoPeriodo = exportaciones.reduce((m, r) => (String(r.periodo) > m ? String(r.periodo) : m), '');
const [ultimoAnio, ultimoMes] = ultimoPeriodo.split('-').map(Number) as [number, number];
const anioCompleto = ultimoMes === 12 ? ultimoAnio : ultimoAnio - 1;

const anual = new Map<number, { volumen: number; fob: number }>();
const destinos = new Map<number, Map<string, { volumen: number; fob: number }>>();
for (const r of exportaciones) {
  const anio = num(r.anio);
  if (anio < 1990 || anio > anioCompleto) continue;
  const a = anual.get(anio) ?? { volumen: 0, fob: 0 };
  a.volumen += num(r.volumen);
  a.fob += num(r.valor_fob_usd);
  anual.set(anio, a);
  const porPais = destinos.get(anio) ?? new Map<string, { volumen: number; fob: number }>();
  const pais = String(r.pais_destino);
  const d = porPais.get(pais) ?? { volumen: 0, fob: 0 };
  d.volumen += num(r.volumen);
  d.fob += num(r.valor_fob_usd);
  porPais.set(pais, d);
  destinos.set(anio, porPais);
}

write('exportaciones.json', {
  anual: [...anual.entries()]
    .sort(([a], [b]) => a - b)
    .map(([anio, a]) => ({ anio, volumen: Math.round(a.volumen), fob: Math.round(a.fob) })),
  destinos: Object.fromEntries(
    [...destinos.entries()].map(([anio, porPais]) => [
      anio,
      [...porPais.entries()]
        .filter(([, d]) => d.volumen > 0)
        .sort(([, a], [, b]) => b.volumen - a.volumen)
        .slice(0, 10)
        .map(([pais, d]) => [pais, Math.round(d.volumen), Math.round(d.fob)]),
    ]),
  ),
});

// ---------------------------------------------------------------------------
// Directorio de aserraderos (solo sociedades por nombre; el resto, agregado)
// ---------------------------------------------------------------------------
const ORDEN_REGIONES = ['05', '13', '06', '07', '16', '08', '09', '14', '10', '11', '12'];
const resumen = load('directorio_resumen.json');
const empresasDir = load('directorio_aserraderos.json');
const rangos = [...new Map(resumen.map((r) => [String(r.produccion_rango), num(r.produccion_min)])).entries()]
  .sort((a, b) => a[1] - b[1])
  .map(([nombre]) => nombre);
const idxRango = (r: Row[string]) => rangos.indexOf(String(r));
const regionesDir = [...new Map(resumen.map((r) => [String(r.region_codigo), String(r.region)])).entries()]
  .sort(([a], [b]) => (ORDEN_REGIONES.indexOf(a) + 1 || 99) - (ORDEN_REGIONES.indexOf(b) + 1 || 99))
  .map(([codigo, nombre]) => ({ codigo, nombre }));
write('directorio.json', {
  anio: num(resumen[0]?.anio ?? null),
  rangos,
  regiones: regionesDir,
  resumen: resumen.map((r) => [String(r.region_codigo), idxRango(r.produccion_rango), num(r.aserraderos), num(r.sociedades)]),
  empresas: empresasDir
    .map((r) => [String(r.razon_social), String(r.region_codigo), r.provincia ?? '', r.ciudad ?? '', idxRango(r.produccion_rango), r.especies ?? ''])
    .sort((a, b) => Number(b[4]) - Number(a[4]) || String(a[0]).localeCompare(String(b[0]), 'es')),
  // Otras plantas (astillas, postes, tableros) de cada empresa: { empresa: [industria, productos, región, ciudad, rango][] }.
  procesos: load('directorio_otras_industrias.json').reduce<Record<string, [string, string, string, string, string][]>>((acc, r) => {
    const e = String(r.empresa);
    (acc[e] ??= []).push([String(r.industria), String(r.productos ?? ''), String(r.region ?? ''), String(r.ciudad ?? ''), String(r.produccion_rango ?? '')]);
    return acc;
  }, {}),
});

// ---------------------------------------------------------------------------
// Certificados FSC (revisión manual de las sociedades más grandes)
// ---------------------------------------------------------------------------
const fscFilas = load('certificaciones_fsc.json');
const plantasPorEmpresa = new Map<string, { regiones: Set<string>; plantas: number; rango: number }>();
for (const r of empresasDir) {
  const base = String(r.razon_social).replace(/\s*\(.*\)\s*$/, '').trim();
  const p = plantasPorEmpresa.get(base) ?? { regiones: new Set<string>(), plantas: 0, rango: -1 };
  p.regiones.add(String(r.region_codigo));
  p.plantas += 1;
  p.rango = Math.max(p.rango, idxRango(r.produccion_rango));
  plantasPorEmpresa.set(base, p);
}
write('fsc.json', {
  fecha: String(fscFilas[0]?.fecha_revision ?? ''),
  umbral: rangos.find((r) => /^20\.001/.test(r)) ?? '',
  empresas: fscFilas
    .map((r) => {
      const p = plantasPorEmpresa.get(String(r.razon_social));
      return [
        String(r.razon_social),
        String(r.estado),
        r.coincidencia ?? '',
        r.nombre_fsc ?? '',
        r.codigo_certificado ?? '',
        r.url ?? '',
        [...(p?.regiones ?? [])].sort((a, b) => ORDEN_REGIONES.indexOf(a) - ORDEN_REGIONES.indexOf(b)),
        p?.plantas ?? 0,
        p?.rango ?? -1,
        r.pefc_estado === 'Vigente' ? String(r.pefc_codigo ?? '') : '',
        r.pefc_estado === 'Vigente' ? String(r.pefc_url ?? '') : '',
      ];
    })
    .sort((a, b) => Number(b[8]) - Number(a[8]) || String(a[0]).localeCompare(String(b[0]), 'es')),
});

// ---------------------------------------------------------------------------
// Metadatos de los conjuntos completos
// ---------------------------------------------------------------------------
const catalog = JSON.parse(readFileSync(join(dataDir, 'catalog.json'), 'utf8')) as {
  datasets: { id: string; title: string; rows: number; coverage: { desde: string; hasta: string }; updated: string; files: { csv: string; json: string } }[];
};
write('meta.json', {
  actualizado: catalog.datasets.map((d) => d.updated).sort().at(-1),
  conjuntos: catalog.datasets.map((d) => ({
    id: d.id,
    titulo: d.title,
    filas: d.rows,
    desde: d.coverage.desde,
    hasta: d.coverage.hasta,
    archivos: d.files,
  })),
});

console.log(`Datos del sitio generados en ${outDir} (precios: ${Object.keys(series).length} series, exportaciones hasta ${anioCompleto}).`);
