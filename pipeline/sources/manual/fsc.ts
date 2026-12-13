/**
 * Revisión manual de certificados FSC de los aserraderos más grandes.
 *
 * FSC no publica su base de certificados con licencia abierta ni permite
 * exportarla: su buscador (https://search.fsc.org) es de consulta. Por eso
 * esta lista no se descarga de forma automática: se armó revisando a mano,
 * uno por uno, en el buscador oficial a las sociedades del directorio de
 * INFOR con producción sobre 20.000 m³ al año.
 *
 * Para actualizarla: repetir la búsqueda de cada empresa en search.fsc.org,
 * corregir estado, código y enlace, y cambiar FECHA_REVISION.
 *
 * PEFC (en Chile, el sistema CERTFOR) se revisó en su buscador público
 * (https://one.pefc.org) filtrando por Chile, cadena de custodia y estado
 * vigente, y comparando esa lista con las mismas sociedades.
 *
 * Coincidencia:
 * - "exacta": el titular del certificado tiene el mismo nombre que en INFOR
 *   (salvo mayúsculas, puntuación o abreviaturas de la misma forma societaria),
 *   o la planta figura como sitio del certificado.
 * - "similar": un nombre parecido que probablemente es la misma empresa (por
 *   ejemplo, cambió de S.A. a SpA), pero no se pudo confirmar.
 */

import type { Dataset, DatasetSpec, Row } from '../../types.ts';

export const FECHA_REVISION = '2026-12-13';

const BUSCADOR = 'https://search.fsc.org';
const BUSCADOR_PEFC = 'https://one.pefc.org';

/** Certificados PEFC vigentes de cadena de custodia: [razón social en INFOR, código, ruta de la ficha]. */
const PEFC: [string, string, string][] = [
  ['CMPC Maderas SpA', 'SGSCH-PEFC-COC-820009', '/search/entity/99893458-7ecd-4f48-9f61-866ea79b8569'],
  ['Maderas Arauco S.A.', 'SGSCH-PEFC-COC-820010', '/search/entity/e7434c03-b948-46dc-8da9-420d78f15419'],
];

type Estado = 'Vigente' | 'Terminado' | 'No encontrado';
type Coincidencia = 'exacta' | 'similar' | null;

/** [razón social en INFOR, nombre en FSC, estado, código, ruta del certificado, coincidencia]. */
const REVISION: [string, string | null, Estado, string | null, string | null, Coincidencia][] = [
  ['3 Volcanes SpA', '3 Volcanes SpA', 'Vigente', 'PBN-COC-073318', '/en/certificate/a02Do0000014zFKIAY/', 'exacta'],
  ['Agrícola y Forestal Bagaro Ltda.', 'Agrícola y Forestal Bagaro SpA', 'Vigente', 'SA-COC-002097', '/en/certificate/a0240000005sSEtAAM/', 'similar'],
  ['AISA SpA', 'Aisa Trading SpA.', 'Vigente', 'NEO-COC-143583', '/en/certificate/a02f300000gK50QAAS/', 'similar'],
  ['Aserradero de Maderas Ind. San Ignacio Ltda.', 'Asermain San Ignacio Ltda.', 'Vigente', 'SA-COC-004733', '/en/certificate/a023300000VTlS3AAL/', 'similar'],
  ['Aserradero Los Castaños Ltda.', 'Aserradero Los Castaños Ltda.', 'Vigente', 'PBN-COC-037768', '/en/certificate/a02f300000gKUn9AAG/', 'exacta'],
  ['Aserradero Poco a Poco Ltda.', 'Aserradero Poco a Poco SPA', 'Vigente', 'PBN-COC-007418', '/en/certificate/a023300000WM0EUAA1/', 'similar'],
  ['Aserraderos Blocks and Cutstock SpA', 'Blocks and Cutstock S.A.', 'Vigente', 'SA-COC-002109', '/en/certificate/a0240000005sTKZAA2/', 'similar'],
  ['Aserraderos JCE S.A.', 'Aserraderos JCE S.A.', 'Vigente', 'PBN-COC-007099', '/en/certificate/a024000000AF7GaAAL/', 'exacta'],
  ['Aserraderos Loncoche S.A.', 'CMPC Maderas SpA - Aserraderos Loncoche S.A.', 'Vigente', 'SGSCH-COC-810015', '/en/certificate/a0240000008iy9pAAA/', 'exacta'],
  ['Aserraderos Mestre S.A.', 'Aserraderos Mestre Ltda.', 'Vigente', 'SA-COC-004433', '/en/certificate/a024000000M31YhAAJ/', 'similar'],
  ['CMPC Maderas SpA', 'CMPC Maderas SpA', 'Vigente', 'SGSCH-COC-810015', '/en/certificate/a0240000008iy9pAAA/', 'exacta'],
  ['Com. de Maderas Impregnadas Concon Ltda.', null, 'No encontrado', null, null, null],
  ['Comercial Guivar Ltda.', 'Comercial Guivar Ltda.', 'Vigente', 'PBN-COC-007849', '/en/certificate/a02f300000gIbRiAAK/', 'exacta'],
  ['Compañía Maderera del Bio Bio SpA', 'Comabio SpA', 'Terminado', 'SA-COC-010206', '/en/certificate/a02f300000gWt2TAAS/', 'similar'],
  ['Consorcio Maderero S.A.', 'Consorcio Maderero S.A.', 'Vigente', 'SA-COC-004971', '/en/certificate/a023300000Z7X8HAAV/', 'exacta'],
  ['Foraction Chili S.A.', 'Foraction Chili SpA', 'Vigente', 'SA-COC-002394', '/en/certificate/a0240000005bcjYAAQ/', 'similar'],
  ['Forestal Andes Ltda.', 'Forestal Andes Limitada', 'Vigente', 'SA-COC-006141', '/en/certificate/a02f300000e1Dc4AAE/', 'exacta'],
  ['Forestal Camelio Ltda.', 'Forestal Camelio Ltda', 'Vigente', 'SA-COC-004997', '/en/certificate/a023300000ZWyobAAD/', 'exacta'],
  ['Forestal León Ltda.', 'Forestal León Ltda', 'Vigente', 'SA-COC-004937', '/en/certificate/a023300000Yj6LzAAJ/', 'exacta'],
  ['Forestal Maderas Cerro El Padre Ltda.', 'Forestal Maderas Cerro el Padre Ltda.', 'Vigente', 'SA-COC-015894', '/en/certificate/a02UV00000H0ZdVYAV/', 'exacta'],
  ['Forestal Melinka Ltda.', 'Forestal Melinka Ltda', 'Vigente', 'SA-COC-006345', '/en/certificate/a02f300000gJFKgAAO/', 'exacta'],
  ['Forestal Santa Blanca S.A.', 'Forestal Santa Blanca S. A.', 'Vigente', 'SA-COC-005576', '/en/certificate/a024000000M68avAAB/', 'exacta'],
  ['Forestal Santa Loreto S.A.', 'Forestal Santa Loreto S.A.', 'Vigente', 'SA-COC-006453', '/en/certificate/a02f300000gJrqAAAS/', 'exacta'],
  ['Forestal y Agrícola Yukon Ltda.', 'Forestal y Agricola Yukon Limitada', 'Vigente', 'SA-COC-013355', '/en/certificate/a024y00000jqfp1AAA/', 'exacta'],
  ['Forestal y Aserradero Leonera Ltda.', 'Forestal y Aserraderos Leonera Ltda', 'Vigente', 'SA-COC-004994', '/en/certificate/a023300000ZWypoAAD/', 'exacta'],
  ['Ind. Madeex S.A.', 'Industrial Madeex SpA.', 'Vigente', 'SA-COC-006096', '/en/certificate/a02f300000e13K3AAI/', 'similar'],
  ['Ind. Maderera Los Castaños Ltda.', 'Industria Maderera Los Castaños SPA', 'Vigente', 'PBN-COC-082734', '/en/certificate/a02UV00000F7UojYAF/', 'similar'],
  ['Industria Maderera Prosperidad Ltda.', 'Industria Maderera Prosperidad Ltda', 'Vigente', 'SA-COC-015854', '/en/certificate/a02UV00000GJp5dYAD/', 'exacta'],
  ['Industrial Agrifor Ltda.', 'Industrial Agrifor Ltda', 'Vigente', 'SA-COC-006067', '/en/certificate/a02f300000e0wdbAAA/', 'exacta'],
  ['Industrial Glover SpA', 'Industrial Glover SpA.', 'Vigente', 'SA-COC-003131', '/en/certificate/a0240000009CbpgAAC/', 'exacta'],
  ['Laminadora Los Ángeles S.A.', 'Laminadora Los Angeles S.A.', 'Vigente', 'SA-COC-004251', '/en/certificate/a024000000IXVR7AAP/', 'exacta'],
  ['Maderas Arauco S.A.', 'MADERAS ARAUCO S.A.', 'Vigente', 'SGSCH-COC-010097', '/en/certificate/a024000000J1slYAAR/', 'exacta'],
  ['Maderas de Exportación DOS S.A.', 'Maderas de Exportación Dos S.A', 'Vigente', 'SA-COC-004876', '/en/certificate/a023300000XTwvyAAD/', 'exacta'],
  ['Maderas Martín Ltda.', 'Maderas Martín Ltda.', 'Vigente', 'SA-COC-003150', '/en/certificate/a0240000009R2wuAAC/', 'exacta'],
  ['Masisa S.A.', 'MASISA S.A.', 'Vigente', 'SGSCH-COC-000687', '/en/certificate/a0240000005sSkhAAE/', 'exacta'],
  ['Mauricio Muñoz y Cía. Ltda.', 'Mauricio Muñoz y Cía Ltda.', 'Vigente', 'SA-COC-004250', '/en/certificate/a024000000IR513AAD/', 'exacta'],
  ['Procesadora de Maderas Los Ángeles S.A.', 'Procesadora de Maderas Los Ángeles Spa', 'Vigente', 'NEO-COC-011257', '/en/certificate/a0240000005sTCAAA2/', 'similar'],
  ['Soc. For. Agr. Com. e Industrial Fátima Ltda.', 'Sociedad Forestal Agrícola Comercial e Industrial Fatima Limitada', 'Vigente', 'SA-COC-004531', '/en/certificate/a024000000Ors9wAAB/', 'exacta'],
  ['Soc. Juan Latsague Hickmann y Cía. Ltda.', 'Juan Carlos Latsague Cía. Ltda.', 'Vigente', 'PBN-COC-007561', '/en/certificate/a023300000azJadAAE/', 'similar'],
];

export const FSC_SPEC: DatasetSpec = {
  id: 'certificaciones_fsc',
  title: 'Certificados FSC y PEFC de los aserraderos más grandes (revisión manual)',
  description:
    'Estado del certificado FSC de cadena de custodia de las sociedades del directorio de INFOR con producción sobre 20.000 m³ al año, revisado a mano en el buscador oficial de FSC. Indica si el nombre del titular coincide exactamente o solo es similar. Incluye además el certificado PEFC (CERTFOR) vigente, revisado en el buscador de PEFC.',
  source: { name: 'FSC Search y PEFC Find Certified (revisión manual)', url: BUSCADOR },
  frequency: 'anual',
  key: ['razon_social'],
  columns: [
    { name: 'periodo', type: 'period', description: 'Mes de la revisión (AAAA-MM).' },
    { name: 'fecha_revision', type: 'string', description: 'Fecha de la revisión (AAAA-MM-DD).' },
    { name: 'razon_social', type: 'string', description: 'Razón social del titular según el directorio de INFOR (sin el nombre de la planta).' },
    { name: 'nombre_fsc', type: 'string', description: 'Nombre del titular o sitio en el buscador de FSC.' },
    { name: 'estado', type: 'string', description: 'Vigente, Terminado o No encontrado.' },
    { name: 'codigo_certificado', type: 'string', description: 'Código del certificado FSC.' },
    { name: 'url', type: 'string', description: 'Ficha del certificado en el buscador de FSC.' },
    { name: 'coincidencia', type: 'string', description: 'exacta o similar (ver descripción del conjunto).' },
    { name: 'pefc_estado', type: 'string', description: 'Vigente si la sociedad tiene un certificado PEFC de cadena de custodia vigente; No encontrado si no.' },
    { name: 'pefc_codigo', type: 'string', description: 'Código del certificado PEFC.' },
    { name: 'pefc_url', type: 'string', description: 'Ficha del certificado en el buscador de PEFC.' },
  ],
};

export async function fetchFsc(): Promise<Dataset[]> {
  const pefc = new Map(PEFC.map(([razon, codigo, ruta]) => [razon, { codigo, url: `${BUSCADOR_PEFC}${ruta}` }]));
  const rows: Row[] = REVISION.map(([razon, nombre, estado, codigo, ruta, coincidencia]) => ({
    periodo: FECHA_REVISION.slice(0, 7),
    fecha_revision: FECHA_REVISION,
    razon_social: razon,
    nombre_fsc: nombre,
    estado,
    codigo_certificado: codigo,
    url: ruta ? `${BUSCADOR}${ruta}` : null,
    coincidencia,
    pefc_estado: pefc.has(razon) ? 'Vigente' : 'No encontrado',
    pefc_codigo: pefc.get(razon)?.codigo ?? null,
    pefc_url: pefc.get(razon)?.url ?? null,
  }));
  return [{ spec: FSC_SPEC, rows }];
}
