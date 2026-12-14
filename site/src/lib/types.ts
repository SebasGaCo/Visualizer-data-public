export interface AnioRegion {
  anio: number;
  produccion: number;
  trozos: number;
  trabajando: number;
  paralizados: number;
  grandes: number;
  medianos: number;
  pequenos: number;
}

export interface RegionData {
  codigo: string;
  nombre: string;
  serie: AnioRegion[];
}

export interface ProduccionData {
  anios: number[];
  nacional: AnioRegion[];
  regiones: RegionData[];
}

export interface PreciosData {
  productos: string[];
  especies: { id: string; nombre: string }[];
  /** Clave `producto|especie` → [periodo AAAA-MM, precio en pesos por m³]. */
  series: Record<string, [string, number][]>;
  /** Periodo AAAA-MM → [dólar en pesos, UF en pesos]. */
  cambio: Record<string, [number | null, number | null]>;
}

export interface ExportacionesData {
  anual: { anio: number; volumen: number; fob: number }[];
  /** Año → [país, volumen m³, valor FOB USD], ordenado por volumen. */
  destinos: Record<string, [string, number, number][]>;
}

export interface DirectorioData {
  anio: number;
  /** Rangos de producción anual (m³), de menor a mayor. */
  rangos: string[];
  regiones: { codigo: string; nombre: string }[];
  /** [región, índice de rango, aserraderos, sociedades]. */
  resumen: [string, number, number, number][];
  /** [razón social, región, provincia, ciudad, índice de rango, especies]. */
  empresas: [string, string, string, string, number, string][];
  /** Otras plantas de cada empresa (razón social sin planta): [industria, productos, región, ciudad, rango de producción]. */
  procesos: Record<string, [string, string, string, string, string][]>;
}

export type EstadoFsc = 'Vigente' | 'Terminado' | 'No encontrado';

export interface FscData {
  /** Fecha de la revisión manual (AAAA-MM-DD). */
  fecha: string;
  /** Rango de producción desde el que se revisó. */
  umbral: string;
  /**
   * [razón social, estado FSC, coincidencia, nombre en FSC, código FSC, enlace FSC, regiones, plantas,
   * índice del mayor rango, código PEFC vigente ('' si no tiene), enlace PEFC].
   */
  empresas: [string, EstadoFsc, '' | 'exacta' | 'similar', string, string, string, string[], number, number, string, string][];
}

export interface MetaData {
  actualizado: string;
  conjuntos: {
    id: string;
    titulo: string;
    filas: number;
    desde: string;
    hasta: string;
    archivos: { csv: string; json: string };
  }[];
}

export type Moneda = 'clp' | 'usd' | 'uf';
export type Medida = 'volumen' | 'fob';
export type Seccion = 'produccion' | 'precios' | 'exportaciones' | 'directorio' | 'certificaciones';
