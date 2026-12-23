/** Cobro del autor, sin monto: cada quien pone el que quiera. */
export const PAYPAL = 'https://paypal.me/Johandry1601';

/** La misma dirección va en la ficha de la tienda. */
export const PRIVACY = 'https://github.com/JohandryViles/foquito/blob/main/PRIVACIDAD.md';

/** URL base sin barra final, o null si no es una dirección https válida. */
export function normalizeBaseUrl(input: string, allowHttp = false): string | null {
  const text = input.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:')) return null;
  if (url.username || url.password) return null;
  // Chrome convierte en dominio casi cualquier texto, incluso con espacios.
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(url.hostname)) return null;
  // Es habitual pegar la dirección de una página concreta en vez de la raíz.
  const path = url.pathname
    .replace(/\/(?:my|login|course|mod|user|calendar|grade)(?:\/.*)?$/, '')
    .replace(/\/(?:index\.php)?$/, '');
  return url.origin + path;
}

/** Patrón de permiso para ese único dominio (los patrones no llevan puerto). */
export function originPattern(baseUrl: string): string {
  const url = new URL(baseUrl);
  return `${url.protocol}//${url.hostname}/*`;
}

/** La dirección, si pertenece al Moodle configurado. */
export function moodleUrl(value: unknown, baseUrl: string): URL | null {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value, `${baseUrl}/`);
    const base = new URL(baseUrl);
    const prefix = base.pathname.replace(/\/$/, '');
    return url.origin === base.origin && url.pathname.startsWith(`${prefix}/`) ? url : null;
  } catch {
    return null;
  }
}

/** La dirección con la que se lee un archivo usando la clave de acceso, o null si no es un archivo de ese Moodle. */
export function fileUrl(value: unknown, baseUrl: string): string | null {
  const url = moodleUrl(value, baseUrl);
  if (!url || !/\/pluginfile\.php(?:\/|$)/.test(url.pathname)) return null;
  if (!url.pathname.includes('/webservice/pluginfile.php')) url.pathname = url.pathname.replace('/pluginfile.php', '/webservice/pluginfile.php');
  return url.href;
}
