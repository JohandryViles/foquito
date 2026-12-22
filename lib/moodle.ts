import type { Access } from './types';
import { fileUrl } from './urls';

const TIMEOUT_MS = 20_000;
const FILE_TIMEOUT_MS = 300_000;

export class MoodleError extends Error {}

/** No hay sesión de Moodle abierta en el navegador. */
export class SessionExpiredError extends Error {
  constructor() {
    super('No hay una sesión de Moodle abierta en este navegador.');
  }
}

/** La clave de acceso caducó, se anuló o no alcanza para esta consulta. Moodle no siempre distingue los tres casos. */
export class KeyRejectedError extends MoodleError {
  constructor() {
    super('Moodle no dio acceso a esta información.');
  }
}

/** Una consulta a los servicios de Moodle, con la clave de acceso o con la sesión del navegador. */
export type Call = (method: string, args?: object) => Promise<any>;

async function request(url: string, init: RequestInit = {}, timeout = TIMEOUT_MS): Promise<Response> {
  const options: RequestInit = { credentials: 'include', cache: 'no-store', ...init };
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') throw new MoodleError('Moodle tardó demasiado en responder.');
    throw error;
  }
}

const OFFLINE = 'No se pudo conectar con Moodle. Revisa tu conexión.';

async function post(url: string, init: RequestInit, timeout?: number): Promise<Response> {
  let response: Response;
  try {
    response = await request(url, { method: 'POST', ...init }, timeout);
  } catch (error) {
    throw error instanceof MoodleError ? error : new MoodleError(OFFLINE);
  }
  if (!response.ok) throw new MoodleError(`Moodle respondió con un error (HTTP ${response.status}).`);
  return response;
}

const json = (response: Response): Promise<any> =>
  response.json().catch(() => {
    throw new MoodleError('Moodle devolvió una respuesta que no se pudo leer.');
  });

/* ---------- Con la sesión del navegador ---------- */

/** Abre una dirección de Moodle con la sesión del navegador. */
async function visit(url: string): Promise<Response> {
  let response: Response;
  try {
    response = await request(url);
  } catch (error) {
    if (error instanceof MoodleError) throw error;
    // El acceso institucional puede redirigir a Microsoft, donde no hay permiso: fetch falla igual que sin
    // Internet. Sin seguir la redirección se distinguen los dos casos.
    const probe = await request(url, { redirect: 'manual' }).catch(() => null);
    if (probe?.type === 'opaqueredirect') throw new SessionExpiredError();
    throw new MoodleError(OFFLINE);
  }
  if (/\/login\//.test(new URL(response.url).pathname)) throw new SessionExpiredError();
  return response;
}

/** Una página de Moodle con sesión iniciada. */
export async function page(url: string): Promise<string> {
  const response = await visit(url);
  if (!response.ok) throw new MoodleError(`Moodle respondió con un error (HTTP ${response.status}).`);
  const html = await response.text();
  // La página de acceso también trae una sesskey, así que esta no basta para saber si hay sesión.
  if (!html.includes('/login/logout.php')) throw new SessionExpiredError();
  return html;
}

export function findSesskey(html: string): string | null {
  return (
    html.match(/["']?sesskey["']?\s*:\s*["']([A-Za-z0-9]{6,32})["']/)?.[1] ??
    html.match(/\/login\/logout\.php\?sesskey=([A-Za-z0-9]{6,32})/)?.[1] ??
    null
  );
}

const EXPIRED_CODES = new Set(['servicerequireslogin', 'requireloginerror', 'invalidsesskey', 'sessiontimedout', 'sessionerroruser']);

/** Solo llega a los servicios que usan las propias páginas de Moodle: el calendario sí, el contenido de las materias no. */
export async function withSession(baseUrl: string): Promise<Call> {
  const sesskey = findSesskey(await page(`${baseUrl}/my/`));
  if (!sesskey) throw new MoodleError('No se encontró la clave de sesión en la página de Moodle.');
  return async (method, args = {}) => {
    const payload = await json(await post(`${baseUrl}/lib/ajax/service.php?sesskey=${sesskey}&info=${method}`, {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ index: 0, methodname: method, args }]),
    }));
    const result = Array.isArray(payload) ? payload[0] : payload;
    if (result && !result.error && result.data) return result.data;
    const code = String(result?.exception?.errorcode ?? result?.errorcode ?? 'desconocido');
    if (EXPIRED_CODES.has(code)) throw new SessionExpiredError();
    throw new MoodleError(`Moodle no permitió la consulta (${code}).`);
  };
}

/* ---------- Con la clave de acceso ---------- */

/** PHP espera las listas y los objetos como a[0][b]=c. */
function fields(value: unknown, name = ''): [string, string][] {
  if (value === null || typeof value !== 'object') return [[name, String(typeof value === 'boolean' ? Number(value) : value)]];
  return Object.entries(value).flatMap(([key, item]) => fields(item, name ? `${name}[${key}]` : key));
}

function rejection({ errorcode, message, error }: any): MoodleError {
  // «accessexception» es lo que responde la primera consulta después de que la clave caduca.
  if (errorcode === 'invalidtoken' || errorcode === 'accessexception') return new KeyRejectedError();
  if (errorcode === 'nopermissiontoviewgrades') return new MoodleError('El docente no muestra las calificaciones de esta materia.');
  return new MoodleError(`Moodle no permitió la consulta: ${message ?? error ?? errorcode}`);
}

export const withKey = (baseUrl: string, token: string): Call => async (method, args = {}) => {
  const reply = await json(await post(`${baseUrl}/webservice/rest/server.php?moodlewsrestformat=json`, {
    credentials: 'omit',
    body: new URLSearchParams([['wstoken', token], ['wsfunction', method], ...fields(args)]),
  }));
  if (reply?.exception) throw rejection(reply);
  return reply;
};

/** La clave va en el enlace con el que Moodle abre su app: «sitio:::clave:::clave privada», en base64. */
export function findKey(html: string): string | null {
  const encoded = html.match(/:\/\/token=([A-Za-z0-9+/]+=*)/)?.[1];
  if (!encoded) return null;
  try {
    return atob(encoded).split(':::')[1]?.match(/^[A-Za-z0-9]+$/)?.[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Pide la clave con la que la app oficial sigue conectada durante semanas. Moodle la da a quien ya tiene la sesión
 * abierta, así que la contraseña nunca pasa por la extensión. Devuelve null si ese Moodle no da claves a las aplicaciones.
 */
export async function requestAccess(baseUrl: string): Promise<Access | null> {
  // Sin sesión, launch.php deja una cookie que desviaría a la app el siguiente inicio de sesión: se comprueba antes.
  await page(`${baseUrl}/my/`);
  // Con «confirmed» responde con una página en vez de abrir la app.
  const query = new URLSearchParams({ service: 'moodle_mobile_app', passport: crypto.randomUUID(), confirmed: '1' });
  const response = await visit(`${baseUrl}/admin/tool/mobile/launch.php?${query}`);
  const token = response.ok ? findKey(await response.text()) : null;
  if (!token) return null;
  const site = await withKey(baseUrl, token)('core_webservice_get_site_info');
  return { token, userId: site.userid };
}

/** La clave viaja en el cuerpo, y solo hacia el Moodle elegido, para que no quede en direcciones ni historiales. */
export async function fetchFile(baseUrl: string, token: string, url: string): Promise<Blob> {
  const address = fileUrl(url, baseUrl);
  if (!address) throw new MoodleError('Ese archivo no está en tu Moodle.');
  const response = await post(address, { credentials: 'omit', body: new URLSearchParams({ token }) }, FILE_TIMEOUT_MS);
  // Los errores llegan con código 200 y un JSON en lugar del archivo.
  if (response.headers.get('Content-Type')?.includes('json') && !/\.json$/i.test(new URL(address).pathname)) throw rejection(await json(response));
  return response.blob().catch(() => {
    throw new MoodleError('La descarga se interrumpió.');
  });
}
