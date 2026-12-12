/**
 * Contratos comunes del pipeline. Cada fuente de datos es un "conector" que
 * descarga datos crudos y los devuelve como uno o más conjuntos de datos
 * normalizados (filas planas con columnas documentadas).
 *
 * Para agregar una fuente nueva basta con implementar `Connector` y
 * registrarlo en `pipeline/connectors.ts`.
 */

export type CellValue = string | number | null;
export type Row = Record<string, CellValue>;

export type ColumnType = 'string' | 'integer' | 'number' | 'period';

export interface ColumnSpec {
  name: string;
  type: ColumnType;
  description: string;
  /** Unidad de medida, si aplica (m3, CLP, USD, personas...). */
  unit?: string;
}

export interface DatasetSpec {
  /** Identificador estable; también es el nombre de los archivos de salida. */
  id: string;
  title: string;
  description: string;
  source: { name: string; url: string };
  /** Frecuencia de los datos en la fuente original. */
  frequency: 'mensual' | 'trimestral' | 'anual';
  columns: ColumnSpec[];
  /**
   * Columnas que identifican una fila de forma única. Se usan para detectar
   * duplicados y ordenar la salida de forma determinista.
   */
  key: string[];
}

export interface Dataset {
  spec: DatasetSpec;
  rows: Row[];
}

export interface FetchContext {
  /**
   * Si se indica, el conector solo descarga desde este año en adelante;
   * los años anteriores se conservan de la última ejecución.
   */
  desde?: number;
  log: (message: string) => void;
  warn: (message: string) => void;
}

export interface Connector {
  id: string;
  name: string;
  fetch: (context: FetchContext) => Promise<Dataset[]>;
}
