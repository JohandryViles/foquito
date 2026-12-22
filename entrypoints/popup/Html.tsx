import { createElement, Fragment, type ReactNode, useEffect, useMemo, useState } from 'react';
import { nameFromUrl } from '../../lib/files';
import { fetchFile } from '../../lib/moodle';
import { activityRoute } from '../../lib/routes';
import { fileUrl, moodleUrl } from '../../lib/urls';
import { useMoodle } from './context';
import { FileLink } from './Files';

// Lo escriben otras personas, así que no se inserta tal cual: se reconstruye con React usando solo estas etiquetas, sin
// estilos, atributos ni código. De las demás queda el texto, en su propio bloque si lo tenían.
const TAGS = new Set(('p div br hr ul ol li dl dt dd blockquote pre code strong b em i u s del ins mark small sub sup '
  + 'thead tbody tfoot tr th td caption figure figcaption').split(' '));
const BLOCKS = new Set('section article header footer main aside nav center address details summary fieldset legend'.split(' '));
const IGNORED = new Set('script style template noscript form button input select textarea svg'.split(' '));
const MEDIA = 'iframe, video, audio, embed, object';
/** Una dirección escrita como texto, sin la puntuación que la sigue. */
const ADDRESS = /(https?:\/\/[^\s<>"«»]*[^\s<>"«».,;:!?)\]}'])/;
/** Donde los espacios entre etiquetas no son texto. */
const STRUCTURE = new Set('table thead tbody tfoot tr ul ol dl'.split(' '));

interface Props {
  html: string;
  /** Permite abrir dentro de la extensión los enlaces a actividades de esa materia. */
  course: number;
  /** Desde dónde se leen las direcciones relativas, si no es la raíz de Moodle. */
  base?: string;
}

/** Muestra HTML de Moodle. */
export function Html({ html, course, base }: Props) {
  const { baseUrl } = useMoodle();
  const from = base ?? `${baseUrl}/`;
  const body = useMemo(() => parse(html, from), [html, from]);
  return <div className="html">{children(body, course)}</div>;
}

function parse(html: string, from: string): HTMLElement {
  const page = new DOMParser().parseFromString(`<!doctype html>${html}`, 'text/html');
  const base = page.createElement('base');
  base.href = from;
  page.head.prepend(base);
  return page.body;
}

const children = (node: Node, course: number, linked = false): ReactNode[] =>
  [...node.childNodes].map((child, index) => render(child, index, course, linked));

/** `linked` indica que ya se está dentro de un enlace: no puede haber otro. */
function render(node: Node, key: number, course: number, linked: boolean): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    if (STRUCTURE.has((node.parentNode as Element).localName)) return null;
    const parts = linked ? [] : node.textContent!.split(ADDRESS);
    // Al separar por una expresión con un grupo, las posiciones impares son las direcciones.
    return parts.length < 2 ? node.textContent : (
      <Fragment key={key}>{parts.map((part, index) => (index % 2 ? <Anchor key={index} href={part} course={course}>{part}</Anchor> : part))}</Fragment>
    );
  }
  if (!(node instanceof Element) || IGNORED.has(node.localName)) return null;
  const tag = node.localName;
  if (tag === 'br' || tag === 'hr') return createElement(tag, { key });
  if (node instanceof HTMLImageElement) return <Picture key={key} src={node.src} alt={node.alt} width={Number(node.getAttribute('width')) || undefined} linked={linked} />;
  if (node.matches(MEDIA)) {
    const { src, data } = node as HTMLVideoElement & HTMLObjectElement;
    return <Media key={key} src={src || data || node.querySelector('source')?.src || ''} />;
  }
  // El editor de Moodle deja muchos párrafos vacíos.
  if (!node.textContent?.trim() && !node.querySelector(`img, hr, ${MEDIA}`) && tag !== 'td' && tag !== 'th') return null;
  // Un video ya trae su propio enlace.
  if (node instanceof HTMLAnchorElement && !node.querySelector(MEDIA)) return <Anchor key={key} href={node.href} course={course}>{children(node, course, true)}</Anchor>;
  const inside = children(node, course, linked);
  if (/^h[1-6]$/.test(tag)) return <h4 key={key}>{inside}</h4>;
  if (tag === 'table') return <div key={key} className="scroll"><table>{inside}</table></div>;
  if (BLOCKS.has(tag)) return <div key={key}>{inside}</div>;
  if (!TAGS.has(tag)) return <Fragment key={key}>{inside}</Fragment>;
  const span = (name: string) => Number(node.getAttribute(name)) || undefined;
  return createElement(tag, tag === 'td' || tag === 'th' ? { key, colSpan: span('colspan'), rowSpan: span('rowspan') } : { key }, ...inside);
}

function Anchor({ href, course, children }: { href: string; course: number; children: ReactNode }) {
  const { baseUrl } = useMoodle();
  const file = fileUrl(href, baseUrl);
  if (file) return <FileLink file={{ name: nameFromUrl(file), url: file, size: 0 }}>{children}</FileLink>;
  const route = moodleUrl(href, baseUrl) && activityRoute(href, course);
  if (route) return <a href={route}>{children}</a>;
  return /^(?:https?|mailto|tel):/i.test(href) ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : children;
}

function Picture({ src, alt, width, linked }: { src: string; alt: string; width?: number; linked: boolean }) {
  const { baseUrl, token } = useMoodle();
  const file = fileUrl(src, baseUrl);
  const [shown, setShown] = useState(/^data:image\/(?!svg)/i.test(src) ? src : '');
  useEffect(() => {
    if (!file) return;
    let live = true;
    let url = '';
    fetchFile(baseUrl, token, file).then((blob) => {
      if (live) setShown((url = URL.createObjectURL(blob)));
    }, () => {});
    return () => {
      live = false;
      URL.revokeObjectURL(url);
    };
  }, [file, token]);
  if (shown) return <img src={shown} alt={alt} width={width} />;
  if (file) return <span className="muted">[{alt || 'Imagen'}]</span>;
  if (!/^https?:/i.test(src)) return null;
  // Cargar una imagen de otro sitio le avisaría de que alguien la está viendo: se ofrece como enlace.
  return linked ? alt || 'Ver enlace' : <a href={src} target="_blank" rel="noreferrer">{alt || 'Ver imagen'}</a>;
}

/** Los videos y las páginas incrustadas se abren aparte. */
function Media({ src }: { src: string }) {
  const { baseUrl } = useMoodle();
  const file = fileUrl(src, baseUrl);
  if (file) return <FileLink file={{ name: nameFromUrl(file), url: file, size: 0 }}>{nameFromUrl(file)}</FileLink>;
  if (!/^https?:/i.test(src) || !URL.canParse(src)) return null;
  // El reproductor incrustado de YouTube no funciona fuera de una página.
  const video = src.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/)?.[1];
  const href = video ? `https://www.youtube.com/watch?v=${video}` : src;
  const host = new URL(href).hostname.replace(/^www\./, '');
  return <a href={href} target="_blank" rel="noreferrer">{/youtu|vimeo/.test(host) ? 'Ver video en' : 'Abrir'} {host}</a>;
}
