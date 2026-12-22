import { fetchGrade, isForumDone, readAssignment } from './courses';
import { type Call, KeyRejectedError, MoodleError, page, SessionExpiredError, withKey, withSession } from './moodle';
import { courseName, plain } from './text';
import type { Access, Task } from './types';
import { moodleUrl } from './urls';

const EVENTS_PER_REQUEST = 50; // máximo que admite el servicio
const MAX_REQUESTS = 20;
const OVERDUE_DAYS = 30;
const DAY = 86_400_000;

const EDIT_SUBMISSION = /editar entrega|editar env[ií]o|modificar entrega|edit submission/i;
const NOT_SUBMITTED =
  /not submitted|no (?:se ha )?(?:entregad|enviado)|sin entrega|borrador|draft|no attempt|ning[uú]n env[ií]o|todav[ií]a no se han realizado env[ií]os/i;
const SUBMITTED = /submitted for grading|entregad[oa] para|enviad[oa] para|^submitted$|^entregad[oa]$|^enviad[oa]$/i;

export function submissionState(status: string): boolean | null {
  if (NOT_SUBMITTED.test(status)) return false;
  return SUBMITTED.test(status) ? true : null;
}

/** Estado de entrega que muestra la página de una tarea, o null si no se reconoce. */
export function submittedFromPage(html: string): boolean | null {
  const start = html.indexOf('submissionstatustable');
  if (start < 0) return null;
  for (const [, row = ''] of html.slice(start).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((cell) => plain(cell[1]));
    if (/submission status|estado de (?:la )?entrega/i.test(cells[0] ?? '')) return submissionState(cells.at(-1) ?? '');
  }
  return null;
}

interface Candidate extends Task {
  /** Moodle todavía deja hacer algo. */
  open: boolean;
  /** «Editar entrega» puede ser un borrador o una tarea ya entregada. */
  started: boolean;
}

export function taskFromEvent(event: any, baseUrl: string): Candidate | null {
  const seconds = event?.timesort;
  // La apertura de un cuestionario también es un evento, pero no un vencimiento.
  if (typeof seconds !== 'number' || seconds <= 0 || event.eventtype === 'open') return null;
  const module = plain(event.modulename) || 'evento';
  const url = moodleUrl(event.url, baseUrl) ?? moodleUrl(event.action?.url, baseUrl);
  const id = url?.pathname.includes('/mod/') ? url.searchParams.get('id') : null;
  return {
    key: `${module}-${id ?? `evento${event.id}`}-${plain(event.eventtype) || 'due'}`,
    title: plain(event.activityname) || plain(event.name) || 'Actividad sin título',
    course: courseName(event.course?.fullname),
    ...(event.course?.id ? { courseId: event.course.id } : {}),
    module,
    url: url?.href ?? `${baseUrl}/my/`,
    dueAt: seconds * 1000,
    open: event.action?.actionable !== false,
    started: module === 'assign' && !!id && EDIT_SUBMISSION.test(plain(event.action?.name)),
  };
}

/**
 * Si ya no queda nada por hacer. Moodle sigue mostrando como vencido lo que no se entrega en línea, lo que se calificó en
 * clase y los foros en los que ya se participó.
 */
async function isDone({ module, url, courseId, dueAt, open, started }: Candidate, access: Access | null, call: Call, now: number): Promise<boolean> {
  const late = dueAt < now;
  if (late && !open) return true;
  if (!access) return started && submittedFromPage(await page(url)) === true;
  const id = Number(new URL(url).searchParams.get('id'));
  if (!courseId || !id) return false;
  if (started && (await readAssignment(call, courseId, id, now)).work?.state === 'submitted') return true;
  if (!late) return false;
  if (module === 'forum' && (await isForumDone(call, access.userId, courseId, id, now))) return true;
  return !!(await fetchGrade(call, access.userId, courseId, id));
}

/** Repite la respuesta si se vuelve a hacer la misma consulta: varias tareas de una materia piden las mismas notas. */
function once(call: Call): Call {
  const replies = new Map<string, Promise<any>>();
  return (method, args = {}) => {
    const key = method + JSON.stringify(args);
    if (!replies.has(key)) replies.set(key, call(method, args));
    return replies.get(key)!;
  };
}

/** Con la clave de acceso si la hay; si no, con la sesión del navegador. */
export async function fetchTasks(baseUrl: string, access: Access | null, now = Date.now()): Promise<Task[]> {
  const call = once(access ? withKey(baseUrl, access.token) : await withSession(baseUrl));
  const found = new Map<string, Candidate>();
  let after: number | undefined;
  for (let count = 0; ; count++) {
    // Una lista cortada en silencio ocultaría pendientes.
    if (count === MAX_REQUESTS) throw new MoodleError('Moodle devolvió demasiados eventos para leerlos todos.');
    const data = await call('core_calendar_get_action_events_by_timesort', {
      timesortfrom: Math.floor((now - OVERDUE_DAYS * DAY) / 1000),
      limitnum: EVENTS_PER_REQUEST,
      limittononsuspendedevents: true,
      ...(after === undefined ? {} : { aftereventid: after }),
    });
    if (!Array.isArray(data.events)) throw new MoodleError('Moodle devolvió una lista de eventos inesperada.');
    for (const event of data.events) {
      const task = taskFromEvent(event, baseUrl);
      if (task) found.set(task.key, task);
    }
    const last = data.lastid;
    if (data.events.length < EVENTS_PER_REQUEST || typeof last !== 'number' || last === after) break;
    after = last;
  }

  const checked = await Promise.all([...found.values()].map(async (candidate): Promise<Task[]> => {
    const { open, started, ...task } = candidate;
    try {
      if (await isDone(candidate, access, call, now)) return [];
    } catch (error) {
      if (error instanceof SessionExpiredError || error instanceof KeyRejectedError) throw error;
      // Sin confirmar se conserva: es peor ocultar un pendiente que mostrar uno de más.
    }
    return [task];
  }));
  return checked.flat();
}
