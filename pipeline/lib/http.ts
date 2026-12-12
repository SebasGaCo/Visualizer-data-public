/**
 * Cliente HTTP mínimo con reintentos, timeout y pausa entre peticiones,
 * para no sobrecargar los servidores públicos que consultamos.
 */

const USER_AGENT = 'aserrio-chile-datos/0.1 (pipeline de datos abiertos)';

export interface RequestOptions {
  method?: 'GET' | 'POST';
  form?: Record<string, string>;
  /** Número de reintentos ante errores de red o respuestas 5xx. */
  retries?: number;
  timeoutMs?: number;
}

let lastRequestAt = 0;
/** Pausa mínima entre peticiones consecutivas (ms). */
export let politeDelayMs = 400;

export function setPoliteDelay(ms: number): void {
  politeDelayMs = ms;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitTurn(): Promise<void> {
  const elapsed = Date.now() - lastRequestAt;
  if (elapsed < politeDelayMs) await sleep(politeDelayMs - elapsed);
  lastRequestAt = Date.now();
}

export async function request(url: string, options: RequestOptions = {}): Promise<Response> {
  const { method = options.form ? 'POST' : 'GET', form, retries = 3, timeoutMs = 60_000 } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    await waitTurn();
    try {
      const response = await fetch(url, {
        method,
        headers: {
          'user-agent': USER_AGENT,
          ...(form ? { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8' } : {}),
        },
        body: form ? new URLSearchParams(form) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.status >= 500) throw new Error(`HTTP ${response.status} en ${url}`);
      if (!response.ok) {
        // Errores 4xx no se reintentan: indican una petición mal formada.
        throw Object.assign(new Error(`HTTP ${response.status} en ${url}`), { fatal: true });
      }
      return response;
    } catch (error) {
      if ((error as { fatal?: boolean }).fatal) throw error;
      lastError = error;
      if (attempt < retries) await sleep(1000 * 2 ** attempt);
    }
  }
  throw new Error(`Falló la petición tras ${retries + 1} intentos: ${url}`, { cause: lastError });
}

export async function getText(url: string, options?: RequestOptions): Promise<string> {
  return (await request(url, options)).text();
}

export async function getJson<T>(url: string, options?: RequestOptions): Promise<T> {
  return (await request(url, options)).json() as Promise<T>;
}
