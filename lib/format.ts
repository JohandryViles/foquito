export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Días, horas y minutos completos. */
function units(span: number) {
  const minutes = Math.floor(span / 60_000);
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
}

export function duration(span: number): string {
  const { days, hours, minutes } = units(span);
  return [days && plural(days, 'día', 'días'), hours && plural(hours, 'hora', 'horas'), minutes && plural(minutes, 'minuto', 'minutos')]
    .filter(Boolean).join(' y ');
}

export function ago(time: number, now: number): string {
  // Moodle puede leerse en segundo plano unos segundos después de la última vez que la ventana miró la hora.
  const { days, hours, minutes } = units(Math.max(0, now - time));
  if (days) return `hace ${plural(days, 'día', 'días')}`;
  if (hours) return `hace ${plural(hours, 'hora', 'horas')}`;
  if (minutes) return `hace ${plural(minutes, 'minuto', 'minutos')}`;
  return 'hace un momento';
}

export function remaining(dueAt: number, now: number): string {
  if (dueAt < now) return `venció ${ago(dueAt, now)}`;
  const { days, hours, minutes } = units(dueAt - now);
  if (days) return `${days === 1 && !hours ? 'queda' : 'quedan'} ${plural(days, 'día', 'días')}${hours ? ` y ${plural(hours, 'hora', 'horas')}` : ''}`;
  if (hours) return `${hours === 1 ? 'queda' : 'quedan'} ${plural(hours, 'hora', 'horas')}`;
  if (minutes) return `${minutes === 1 ? 'queda' : 'quedan'} ${plural(minutes, 'minuto', 'minutos')}`;
  return 'queda menos de 1 minuto';
}

const format = (time: number, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-EC', options).format(time);

const HALF_YEAR = 183 * 86_400_000;
/** A más de medio año de distancia ya no se sabe de qué año se habla. */
const day = (time: number, now: number): Intl.DateTimeFormatOptions =>
  ({ day: 'numeric', month: 'short', ...(Math.abs(time - now) > HALF_YEAR ? { year: 'numeric' } : {}) });

export const dateTime = (time: number, now = Date.now()) =>
  format(time, { weekday: 'short', ...day(time, now), hour: '2-digit', minute: '2-digit', hour12: false });
export const clock = (time: number) => format(time, { hour: '2-digit', minute: '2-digit', hour12: false });
export const dayMonth = (time: number, now = Date.now()) => format(time, day(time, now));

// Lo que vence a las 00:00 del 23 hay que hacerlo el 22: se muestra como las 24:00 de ese día, para que nadie cuente con
// un día de más.
const isMidnight = (time: number) => new Date(time).setHours(0, 0, 0, 0) === time;
export const dueClock = (time: number) => (isMidnight(time) ? '24:00' : clock(time));
export const dueDay = (time: number, now = Date.now()) => dayMonth(time - 1, now);
export const dueDate = (time: number, now = Date.now()) =>
  isMidnight(time) ? dateTime(time - 1, now).replace(/\d\d:\d\d$/, '24:00') : dateTime(time, now);

/** «Hoy», «Mañana», «Ayer» o el día de la semana. */
export function dayName(time: number, now: number): string {
  const midnight = (value: number) => new Date(value).setHours(0, 0, 0, 0);
  // Se redondea porque un día con cambio de horario no dura 24 horas.
  const days = Math.round((midnight(time) - midnight(now)) / 86_400_000);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  if (days === -1) return 'Ayer';
  return capitalize(format(time, { weekday: 'short' }));
}

const MODULES: Record<string, string> = {
  assign: 'Tarea', quiz: 'Cuestionario', forum: 'Foro', lesson: 'Lección', workshop: 'Taller',
  choice: 'Consulta', feedback: 'Encuesta', data: 'Base de datos', glossary: 'Glosario', scorm: 'SCORM', h5pactivity: 'H5P',
  resource: 'Archivo', folder: 'Carpeta', url: 'Enlace', page: 'Página', book: 'Libro', wiki: 'Wiki', chat: 'Chat',
  bigbluebuttonbn: 'Videoconferencia', attendance: 'Asistencia', lti: 'Herramienta externa',
};
export const moduleName = (module: string) => MODULES[module] ?? 'Actividad';
