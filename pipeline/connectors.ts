/**
 * Registro de conectores. Para sumar una fuente nueva, implementa la
 * interfaz `Connector` (ver `types.ts`) y agrégala a esta lista.
 */

import { fetchAserrio } from './sources/infor/aserrio.ts';
import { fetchDirectorio } from './sources/infor/directorio.ts';
import { fetchExportaciones } from './sources/infor/exportaciones.ts';
import { fetchPrecios } from './sources/infor/precios.ts';
import { fetchFsc } from './sources/manual/fsc.ts';
import { fetchIndicadores } from './sources/mindicador.ts';
import type { Connector } from './types.ts';

export const CONNECTORS: Connector[] = [
  { id: 'aserrio', name: 'INFOR – Industria del Aserrío', fetch: fetchAserrio },
  { id: 'precios', name: 'INFOR – Precios de Productos Forestales', fetch: fetchPrecios },
  { id: 'exportaciones', name: 'INFOR – Exportaciones Forestales', fetch: fetchExportaciones },
  { id: 'directorio', name: 'INFOR – Directorio de la Industria Forestal Primaria', fetch: fetchDirectorio },
  { id: 'fsc', name: 'FSC – Revisión manual de certificados', fetch: fetchFsc },
  { id: 'indicadores', name: 'mindicador.cl – Dólar y UF', fetch: fetchIndicadores },
];
