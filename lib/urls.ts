/** Cobro del autor, sin monto: cada quien pone el que quiera. */
export const PAYPAL = 'https://paypal.me/Johandry1601';

/** La misma dirección va en la ficha de la tienda. */
export const PRIVACY = 'https://github.com/JohandryViles/foquito/blob/main/PRIVACIDAD.md';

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
