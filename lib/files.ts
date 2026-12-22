export interface FileInfo {
  name: string;
  url: string;
  /** Bytes. */
  size: number;
}

const IMAGE = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg)$/i;

/** Lo que el navegador puede mostrar sin descargar. */
export function viewer(name: string): 'pdf' | 'image' | null {
  if (/\.pdf$/i.test(name)) return 'pdf';
  return IMAGE.test(name) ? 'image' : null;
}

export const extension = (name: string) => name.match(/\.(\w{1,5})$/)?.[1]?.toUpperCase() ?? 'Archivo';

export function fileSize(bytes: number): string {
  const [amount, unit] = bytes < 1_048_576 ? [bytes / 1024, 'KB'] : [bytes / 1_048_576, 'MB'];
  return `${amount.toLocaleString('es-EC', { maximumFractionDigits: amount < 10 ? 1 : 0 })} ${unit}`;
}

/** «PDF · 250 KB» */
export const describeFile = ({ name, size }: FileInfo) => [extension(name), size > 0 && fileSize(size)].filter(Boolean).join(' · ');

/** El nombre con el que termina la dirección de un archivo. */
export function nameFromUrl(url: string): string {
  const last = new URL(url).pathname.split('/').at(-1) ?? '';
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}
