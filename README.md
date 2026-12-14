# Aserrío Chile · Datos abiertos

Datos abiertos del **sector aserrío chileno**, descargados automáticamente desde fuentes públicas, limpios y normalizados en **CSV y JSON**, listos para análisis y visualización.

**Sitio en vivo: [aserrio.docadunelabs.cl](https://aserrio.docadunelabs.cl)**

> Fuente principal: **Instituto Forestal (INFOR) – [Datos en Línea](https://wef.infor.cl/index.php/consultas-en-linea)**. Conversión de moneda: **[mindicador.cl](https://mindicador.cl)** (datos del Banco Central de Chile).

## Conjuntos de datos

Todos están en [`data/`](data/). El catálogo completo, con la descripción de cada columna, está en [`data/catalog.json`](data/catalog.json).

| Archivo | Contenido | Frecuencia | Cobertura |
|---|---|---|---|
| `aserrio_estructura` | Producción de madera aserrada, consumo de trozos, capacidad instalada, empleo y aserraderos **trabajando / paralizados**, por región, tipo de aserradero y rango de producción | Anual | 2006 → |
| `aserrio_especies` | Producción y consumo de trozos por especie, región, tipo y rango | Anual | 2006 → |
| `precios` | Precios en CLP de trozos (aserrables, pulpables…), madera aserrada, dimensionada/cepillada y subproductos, por región, provincia, especie y punto de venta | Trimestral | 1990 → |
| `exportaciones` | Volumen y valor FOB (USD) de madera aserrada, cepillada y trozos para aserrar, por producto, especie y país de destino | Mensual | 1980 → |
| `directorio_aserraderos` | Aserraderos trabajando cuyo titular es una **sociedad**: razón social, región, provincia, ciudad, rango de producción anual, productos y especies (sin personas naturales ni datos de contacto) | Anual | Última edición |
| `directorio_resumen` | Aserraderos del directorio por región y rango de producción, separando sociedades de otros titulares | Anual | Última edición |
| `directorio_otras_industrias` | Plantas de astillas, postes y polines, tableros y chapas de las mismas sociedades del directorio de aserraderos: muestra qué otros procesos tiene cada empresa. Sin personas naturales ni datos de contacto | Anual | Última edición |
| `certificaciones_fsc` | Estado del certificado FSC (y PEFC/CERTFOR) de cadena de custodia de las sociedades del directorio con producción sobre 20.000 m³ al año, **revisado a mano** en los buscadores oficiales de FSC y PEFC | Revisión manual | Fecha de revisión |
| `indicadores` | Dólar observado y UF, promedios mensuales (para convertir precios a USD o UF) | Mensual | 1990 → |

### Formatos

- **CSV**: UTF-8 con BOM (se abre directo en Excel con tildes y eñes), separador coma.
- **JSON** columnar, una fila por línea:

  ```json
  {"columns":["anio","region_codigo","region", ...],"rows":[
  [2023,"16","Ñuble", ...],
  ...
  ]}
  ```

  Para convertirlo en una lista de objetos:

  ```js
  const { columns, rows } = await (await fetch('data/precios.json')).json();
  const data = rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i]])));
  ```

### Convenciones

- **Regiones** con su código oficial (CUT): `08` = Biobío, `16` = Ñuble, etc.
- **Periodos** en formato `AAAA-MM`.
- **Tamaño de aserradero** (`tamano`), derivado del rango de producción anual de INFOR: `pequeno` (≤ 5.000 m³), `mediano` (5.001–50.000 m³), `grande` (> 50.000 m³) y `sin_produccion`. Es una convención de este proyecto, no una clasificación oficial.
- **Precios nominales**: los precios en CLP no están ajustados por inflación. Para comparar en el tiempo, conviértelos a UF con `indicadores`.

## Uso

Requiere **Node.js 22.18 o superior** (ejecuta TypeScript de forma nativa, sin compilación). No tiene dependencias en tiempo de ejecución.

```bash
npm install            # solo herramientas de desarrollo (TypeScript, tipos)
npm run data:update    # descarga completa (~2 minutos)
npm test               # pruebas unitarias
npm run typecheck      # verificación de tipos
```

Opciones:

```bash
node pipeline/run.ts --solo=precios,exportaciones   # solo algunos conectores
node pipeline/run.ts --desde=2024                   # actualización incremental
node pipeline/run.ts --salida=otra/carpeta          # otra carpeta de salida
```

En modo incremental se vuelven a descargar solo los años indicados y se conservan los anteriores. Si los datos no cambian, los archivos quedan idénticos byte a byte.

### Actualización automática

El workflow [`update-data.yml`](.github/workflows/update-data.yml) corre el día 5 de cada mes, actualiza los últimos años y hace commit solo si hay cambios. También se puede lanzar a mano desde la pestaña *Actions*.

## Cómo funciona

```
pipeline/
├── run.ts                 # punto de entrada (CLI)
├── connectors.ts          # registro de fuentes
├── types.ts               # contratos: Connector, Dataset, columnas
├── lib/
│   ├── http.ts            # fetch con reintentos, timeout y pausa entre peticiones
│   ├── text.ts            # limpieza de texto y números
│   ├── regions.ts         # catálogo de regiones (CUT) y normalización de nombres
│   ├── validate.ts        # tipos, duplicados y columnas vacías
│   └── output.ts          # escritura CSV/JSON y catálogo
└── sources/
    ├── infor/             # aserrío, precios y exportaciones de INFOR
    └── mindicador.ts      # dólar y UF
```

Cada fuente es un **conector** que descarga los datos crudos y devuelve uno o más conjuntos normalizados con sus columnas documentadas. Después, el pipeline valida tipos y duplicados, ordena las filas de forma determinista y escribe CSV, JSON y el catálogo.

### Sobre la fuente INFOR

INFOR no publica una API documentada. Su portal *Datos en Línea* es un formulario cuyas opciones vienen en el HTML y cuyo botón "Consultar" envía un `POST` que devuelve JSON. El pipeline reproduce ese flujo: lee las opciones disponibles (así incorpora años nuevos sin cambiar código) y consulta año por año, con una pausa entre peticiones para no sobrecargar el servidor.

Algunas particularidades documentadas en el código:

- **Aserrío**: el filtro de región se ignora y siempre se reciben todas las regiones; el desglose por especie aparece solo al pedir producción o consumo por separado.
- **Precios**: hay que enviar las claves de grupo y de sus hijos, y todas las plazas de venta.
- **Exportaciones**: hay que enviar las claves de producto y de mes individuales.

Como validación, la suma de aserraderos de 2023 da **1.125 unidades, 800 trabajando**, igual que el boletín oficial *La Industria del Aserrío 2024* (INFOR, Boletín N°202).

### Agregar una fuente

1. Crea un módulo en `pipeline/sources/` que exporte una función `fetch(context)` que devuelva `Dataset[]` (ver `types.ts`).
2. Declara las columnas (`ColumnSpec`) y la clave única de cada conjunto.
3. Regístralo en `pipeline/connectors.ts`.

## Sitio

La carpeta `site/` contiene el tablero web (React + Vite), publicado en [aserrio.docadunelabs.cl](https://aserrio.docadunelabs.cl). Antes de compilar convierte los datos de `data/` en archivos JSON livianos para el navegador.

```bash
cd site
npm install
npm run dev     # servidor local en http://localhost:5173
npm run build   # versión de producción en site/dist
```

Se publica en Cloudflare Workers con archivos estáticos (configuración en `site/wrangler.jsonc`): directorio raíz `site`, comando de compilación `npm run build`, comando de despliegue `npx wrangler deploy` y variable `NODE_VERSION=24`.

### Sobre el directorio de aserraderos

Viene del [Directorio de la Industria Forestal Primaria](https://wef.infor.cl/index.php/publicaciones/boletines-estadisticos/directorio-industria-forestal) de INFOR, que autoriza su uso citando a INFOR como fuente y prohíbe su comercialización o uso publicitario. Aquí solo se publican por nombre los titulares con forma societaria declarada (S.A., SpA, Ltda., EIRL, etc.); el resto, en su mayoría personas naturales, se cuenta de forma agregada. No se republican direcciones, teléfonos, correos ni sitios web.

### Sobre los certificados FSC y PEFC

FSC no publica su base de certificados como datos abiertos ni permite exportarla, así que `certificaciones_fsc` no se descarga automáticamente: es una revisión hecha a mano en [search.fsc.org](https://search.fsc.org), registrada en `pipeline/sources/manual/fsc.ts` con su fecha. Cada fila indica si el titular del certificado coincide exactamente con el nombre de INFOR o solo es similar (por ejemplo, una SpA donde INFOR registra una S.A.). Las columnas `pefc_*` salen del buscador público de PEFC ([one.pefc.org](https://one.pefc.org)), filtrando por Chile, cadena de custodia y estado vigente, y comparando esa lista con las mismas sociedades. Para actualizarla hay que repetir ambas búsquedas y cambiar la fecha de revisión. Los sellos se mencionan solo por su nombre, sin logos.

## Créditos de datos

- Instituto Forestal (INFOR), Ministerio de Agricultura – *Datos en Línea*: Industria del Aserrío, Precios de Productos Forestales y Exportaciones Forestales.
- mindicador.cl – dólar observado y UF, a partir de datos del Banco Central de Chile.

Los datos pertenecen a sus respectivas fuentes. Este repositorio solo los descarga, normaliza y redistribuye citando su origen.

## Licencia

El código de este repositorio se publica bajo la [licencia MIT](LICENSE). La licencia cubre el código, no los datos: los datos de `data/` pertenecen a sus fuentes y su reutilización debe citarlas y respetar sus condiciones (ver [Créditos de datos](#créditos-de-datos)).

Política de privacidad y aviso legal del sitio: [legal.docadunelabs.cl/aserrio](https://legal.docadunelabs.cl/aserrio/terminos/). Contacto: [contacto@docadunelabs.cl](mailto:contacto@docadunelabs.cl).
