import type { FileInfo } from './files';

// Las pantallas de la extensión. Van en el fragmento de la dirección: así sirven «atrás» y abrir en otra pestaña.
export type Route =
  | { view: 'tasks' | 'courses' }
  | { view: 'course' | 'grades'; course: number }
  | { view: 'activity'; course: number; module: string; id: number }
  | { view: 'file'; file: FileInfo };

export const TASKS = '#/';
export const COURSES = '#/materias';
export const courseRoute = (course: number) => `#/materia/${course}`;
export const gradesRoute = (course: number) => `#/materia/${course}/calificaciones`;
export const fileRoute = ({ name, url }: FileInfo) => `#/archivo?${new URLSearchParams({ name, url })}`;

/** Dónde se ve una actividad de Moodle dentro de la extensión, o null si el enlace no es de una. */
export function activityRoute(url: string, course?: number): string | null {
  const [, module, id] = url.match(/\/mod\/([a-z0-9_]+)\/view\.php\?(?:[^#]*&)?id=(\d+)/) ?? [];
  return course && module && id ? `#/actividad/${course}/${module}/${id}` : null;
}

export function parseRoute(hash: string): Route {
  const [path = '', query] = hash.replace(/^#\/?/, '').split('?');
  const [name, first, second, third] = path.split('/');
  const course = Number(first);
  if (name === 'materias') return { view: 'courses' };
  if (name === 'materia' && course) return { view: second === 'calificaciones' ? 'grades' : 'course', course };
  if (name === 'actividad' && course && /^[a-z0-9_]+$/.test(second ?? '') && Number(third)) {
    return { view: 'activity', course, module: second!, id: Number(third) };
  }
  if (name === 'archivo') {
    const file = new URLSearchParams(query);
    return { view: 'file', file: { name: file.get('name') ?? '', url: file.get('url') ?? '', size: 0 } };
  }
  return { view: 'tasks' };
}
