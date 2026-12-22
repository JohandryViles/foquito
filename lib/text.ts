import { capitalize } from './format';

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', Uuml: 'Ü',
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return ENTITIES[code] ?? whole;
    const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
  });
}

/** Texto plano en una línea. El service worker no tiene DOMParser. */
export function plain(value: unknown): string {
  if (typeof value !== 'string') return '';
  return decodeEntities(value.replace(/<\/?[a-z][^>]*>/gi, ' ')).replace(/\s+/g, ' ').trim();
}

/** Texto plano que conserva los párrafos. */
export const paragraphs = (html: string): string[] =>
  html.replace(/\s+/g, ' ')
    // Estas etiquetas van en medio de una frase: no separan nada.
    .replace(/<\/?(?:a|b|i|u|s|em|strong|span|code|sub|sup|small|mark|font)\b[^>]*>/gi, '')
    .split(/<(?:br|\/(?:p|div|li|h\d|tr))\b[^>]*>/i).map(plain).filter(Boolean);

// Lo que la ULEAM añade al nombre del curso: el paralelo («A -- »), la carrera con el año de la malla
// («/ SOFTWARE 2024 - NS») y los códigos del periodo («--1208690--20262-1»).
const COURSE_SECTION = /^[A-Z0-9]{1,3}\s*--\s*/;
const COURSE_SUFFIX = /\s*\/\s*[^/]*\b(?:19|20)\d{2}\b[^/]*$|\s*--\s*\d.*$/;

// Palabras que van en minúscula salvo al principio o al final, y siglas y números romanos.
const MINOR = /^(?:al?|con|del?|el?|en|las?|los?|no|o|para|por|se|sin|sobre|su|u|una?|y)$/;
const ACRONYM = /^(?:[ivx]+|..|api|iot|sig|tics?|[^aeiouáéíóúü]+)$/;

/** Los cursos llegan en mayúsculas sostenidas. Si el nombre ya trae minúsculas, se respeta. */
function titleCase(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/[\p{L}\p{N}]+/gu, (word, index: number) => {
    const inside = index > 0 && index + word.length < name.length;
    if (MINOR.test(word)) return inside ? word : capitalize(word);
    return ACRONYM.test(word) ? word.toUpperCase() : capitalize(word);
  });
}

export function courseName(raw: unknown): string {
  return titleCase(plain(raw).replace(COURSE_SECTION, '').replace(COURSE_SUFFIX, '').trim());
}
