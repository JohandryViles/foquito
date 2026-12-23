import { afterEach, describe, expect, it, vi } from 'vitest';
import { agenda, byDay } from '../lib/agenda';
import { toolbar } from '../lib/bulb';
import { fetchActivity, fetchChapter, fetchCourses, fetchGrades, fetchReplies, fetchSections } from '../lib/courses';
import { describeFile, nameFromUrl, viewer } from '../lib/files';
import { ago, dateTime, dayMonth, dayName, dueClock, dueDate, dueDay, duration, remaining } from '../lib/format';
import { eventLink, subscriptionLink } from '../lib/google';
import { type Call, checkSite, fetchFile, findKey, findSesskey, KeyRejectedError, MoodleError, requestAccess, SessionExpiredError, withKey } from '../lib/moodle';
import { dueReminders, markPast, nextCheckAt, pruneFired } from '../lib/reminders';
import { activityRoute, fileRoute, parseRoute } from '../lib/routes';
import { fetchTasks, isSubmitted, taskFromEvent } from '../lib/tasks';
import { courseName, paragraphs, plain } from '../lib/text';
import type { Snapshot, Task } from '../lib/types';
import { fileUrl, moodleUrl, normalizeBaseUrl, originPattern } from '../lib/urls';
import { decrypt, encrypt, newKey } from '../lib/vault';
// @ts-expect-error: módulo de JavaScript sin tipos
import { createCampus } from './fake-campus.mjs';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 22, 15);
const BASE = 'https://moodle.test';
const ALL = { 24: true, 6: true, 1: true };
const task = (over: Partial<Task> = {}): Task => ({
  key: 'assign-11-due', title: 'Práctica 3', course: 'Móvil', module: 'assign', url: `${BASE}/mod/assign/view.php?id=11`, dueAt: NOW + 48 * HOUR, ...over,
});

describe('direcciones', () => {
  it('normaliza y rechaza lo que no es https', () => {
    expect(normalizeBaseUrl('aulavirtualmoodle.uleam.edu.ec/')).toBe('https://aulavirtualmoodle.uleam.edu.ec');
    expect(normalizeBaseUrl('https://x.test/moodle/login/index.php')).toBe('https://x.test/moodle');
    expect(normalizeBaseUrl('https://x.test/moodle/my/')).toBe('https://x.test/moodle');
    for (const bad of ['http://x.test', 'javascript:alert(1)', 'https://a:b@x.test', '', 'https://', 'mi moodle', 'moodle']) expect(normalizeBaseUrl(bad)).toBeNull();
    expect(originPattern('https://x.test:8443/moodle')).toBe('https://x.test/*');
  });
  it('solo acepta enlaces del Moodle elegido', () => {
    expect(moodleUrl('/moodle/mod/quiz/view.php?id=1', 'https://x.test/moodle')?.pathname).toBe('/moodle/mod/quiz/view.php');
    expect(moodleUrl('https://otro.test/mod/', 'https://x.test')).toBeNull();
    expect(moodleUrl('https://x.test/moodle2/a', 'https://x.test/moodle')).toBeNull();
    expect(moodleUrl('javascript:alert(1)', 'https://x.test')).toBeNull();
  });
  it('lee los archivos por la dirección que acepta la clave', () => {
    expect(fileUrl('https://x.test/m/pluginfile.php/7/a%20b.pdf', 'https://x.test/m')).toBe('https://x.test/m/webservice/pluginfile.php/7/a%20b.pdf');
    expect(fileUrl('https://x.test/webservice/pluginfile.php/7/a.pdf?forcedownload=1', 'https://x.test')).toBe('https://x.test/webservice/pluginfile.php/7/a.pdf?forcedownload=1');
    expect(fileUrl('https://malo.test/pluginfile.php/7/a.pdf', 'https://x.test')).toBeNull();
    expect(fileUrl('https://x.test/mod/quiz/view.php?id=1', 'https://x.test')).toBeNull();
  });
  it('lleva las actividades a su pantalla y vuelve a leer la ruta', () => {
    const route = activityRoute(`${BASE}/mod/assign/view.php?forceview=1&id=11`, 66)!;
    expect(parseRoute(route)).toEqual({ view: 'activity', course: 66, module: 'assign', id: 11 });
    expect(activityRoute(`${BASE}/mod/assign/view.php?id=11`)).toBeNull();
    expect(activityRoute(`${BASE}/my/`, 66)).toBeNull();
    expect(parseRoute('#/materia/66/calificaciones')).toEqual({ view: 'grades', course: 66 });
    const file = { name: 'guía & más.pdf', url: `${BASE}/webservice/pluginfile.php/1/gu%C3%ADa.pdf?a=1&b=2`, size: 0 };
    expect(parseRoute(fileRoute(file))).toEqual({ view: 'file', file });
    for (const odd of ['', '#', '#/', '#/materia/x', '#/actividad/66/../11', '#/otra']) expect(parseRoute(odd)).toEqual({ view: 'tasks' });
  });
});

describe('textos', () => {
  it('limpia el nombre del curso', () => {
    expect(courseName('A -- DESARROLLO MÓVIL / SOFTWARE 2024 - NS')).toBe('Desarrollo Móvil');
    expect(courseName('ÉTICA / DEONTOLOGÍA--1208690--20262-1')).toBe('Ética / Deontología');
  });
  it('quita las mayúsculas sostenidas sin estropear siglas ni números romanos', () => {
    expect(courseName('BASE DE DATOS II')).toBe('Base de Datos II');
    expect(courseName('CÁLCULO DIFERENCIAL E INTEGRAL')).toBe('Cálculo Diferencial e Integral');
    expect(courseName('LA WEB CON PHP Y API')).toBe('La Web con PHP y API');
    expect(courseName('INGLÉS B1 - GRUPO A')).toBe('Inglés B1 - Grupo A');
    expect(courseName('Taller de iOS')).toBe('Taller de iOS');
  });
  it('quita etiquetas y entidades', () => {
    expect(plain('<b>A &amp; B</b> &#39;x&#39; &lt;3 si 2 < 5')).toBe("A & B 'x' <3 si 2 < 5");
  });
  it('conserva los párrafos cuando hacen falta', () => {
    expect(paragraphs('<h3>Objetivo</h3>\n<p>Una\n app<br>de <b>notas</b>.</p><ul><li>Uno</li>\n<li>Dos &amp; tres</li></ul><p>&nbsp;</p>')).toEqual(['Objetivo', 'Una app', 'de notas.', 'Uno', 'Dos & tres']);
  });
  it('dice cuánto queda', () => {
    expect(remaining(NOW + 80 * HOUR, NOW)).toBe('quedan 3 días y 8 horas');
    expect(remaining(NOW + 24 * HOUR, NOW)).toBe('queda 1 día');
    expect(remaining(NOW + HOUR, NOW)).toBe('queda 1 hora');
    expect(remaining(NOW + 25 * 60_000, NOW)).toBe('quedan 25 minutos');
    expect(remaining(NOW - 49 * HOUR, NOW)).toBe('venció hace 2 días');
    expect(remaining(NOW - 25 * 60_000, NOW)).toBe('venció hace 25 minutos');
  });
  it('dice hace cuánto se leyó Moodle, aunque el reloj de la ventana vaya atrasado', () => {
    expect(ago(NOW - HOUR, NOW)).toBe('hace 1 hora');
    expect(ago(NOW + 20_000, NOW)).toBe('hace un momento');
  });
  it('describe archivos y duraciones', () => {
    expect(describeFile({ name: 'guía.final.docx', url: '', size: 251_904 })).toBe('DOCX · 246 KB');
    expect(describeFile({ name: 'datos.zip', url: '', size: 1_572_864 })).toBe('ZIP · 1,5 MB');
    expect(describeFile({ name: 'LEEME', url: '', size: 0 })).toBe('Archivo');
    expect([viewer('a.PDF'), viewer('a.jpeg'), viewer('pdf.docx')]).toEqual(['pdf', 'image', null]);
    expect(nameFromUrl(`${BASE}/pluginfile.php/1/gu%C3%ADa%20Room.pdf?forcedownload=1`)).toBe('guía Room.pdf');
    expect(nameFromUrl(`${BASE}/pluginfile.php/1/50%25%E0%A4%A.pdf`)).toBe('50%25%E0%A4%A.pdf');
    expect(duration(90 * 60_000)).toBe('1 hora y 30 minutos');
  });
  it('dice el año solo cuando hace falta', () => {
    const now = new Date(2026, 11, 22).getTime();
    expect(dayMonth(new Date(2027, 0, 5).getTime(), now)).toBe('5 ene');
    expect(dayMonth(new Date(2025, 11, 30).getTime(), now)).toBe('30 dic 2025');
    expect(dateTime(new Date(2025, 11, 30, 0, 5).getTime(), now)).toBe('mar, 30 dic 2025, 00:05');
  });
  it('muestra lo que vence a las 00:00 en el último día para hacerlo', () => {
    const now = new Date(2026, 11, 22, 16).getTime();
    const midnight = new Date(2026, 11, 23).getTime();
    expect([dueDate(midnight, now), dueDay(midnight, now), dueClock(midnight)]).toEqual(['mar, 22 dic, 24:00', '22 dic', '24:00']);
    const later = midnight + 60_000;
    expect([dueDate(later, now), dueDay(later, now), dueClock(later)]).toEqual(['mié, 23 dic, 00:01', '23 dic', '00:01']);
  });
});

describe('datos guardados', () => {
  it('se cifran distinto cada vez y solo se leen con su clave', async () => {
    const key = await newKey();
    const data = { token: 'secreto', title: 'Práctica 3: ñandú' };
    const [one, two] = [await encrypt(key, data), await encrypt(key, data)];
    expect(one).not.toBe(two);
    expect(atob(one)).not.toContain('secreto');
    expect(await decrypt(key, one)).toEqual(data);
    expect(await decrypt(await newKey(), one)).toBeUndefined();
    // Lo que guardaban sin cifrar las versiones de prueba, o algo alterado, cuenta como si no hubiera nada.
    for (const other of [data, null, '', 'abc', two.slice(0, -8)]) expect(await decrypt(key, other)).toBeUndefined();
  });
  it('la clave no se puede extraer del navegador', async () => {
    await expect(crypto.subtle.exportKey('raw', await newKey())).rejects.toThrow();
  });
});

describe('foquito de la barra', () => {
  const due = (...hours: number[]) => hours.map((left) => task({ key: String(left), dueAt: NOW + left * HOUR }));
  const look = (tasks: Task[], status: Snapshot['status'] = 'ok') => {
    const { bulb, badge, title } = toolbar({ tasks, status }, NOW);
    return [bulb, badge, title];
  };

  it('se prende con algo por entregar y se pone en rojo si vence en menos de un día', () => {
    expect(look([])).toEqual(['off', '', 'Foquito: nada por entregar']);
    expect(look(due(24))).toEqual(['on', '1', 'Foquito: 1 pendiente']);
    expect(look(due(90, 23))).toEqual(['urgent', '2', 'Foquito: 2 pendientes, algo vence en menos de 24 horas']);
  });
  it('lo vencido que todavía se puede entregar lo deja prendido, no en rojo', () => {
    expect(look(due(-1))).toEqual(['on', '1', 'Foquito: 1 pendiente']);
  });
  it('si no pudo leer Moodle no da a entender que no hay nada', () => {
    expect(look([], 'expired')).toEqual(['off', '!', 'Foquito: no se pudo leer Moodle']);
    expect(look(due(90), 'error')).toEqual(['on', '1', 'Foquito: 1 pendiente, sin actualizar']);
  });
});

describe('orden de la lista', () => {
  const at = (key: string, dueAt: number, title = key) => task({ key, title, dueAt });
  const keys = (tasks: Task[]) => tasks.map((item) => item.key);
  const local = (day: number, hour = 0, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();

  it('pone arriba lo próximo a vencer y aparta lo vencido, con lo más reciente primero', () => {
    const { upcoming, overdue } = agenda([
      at('antigua', NOW - 200 * HOUR), at('ayer', NOW - 20 * HOUR), at('lejana', NOW + 90 * HOUR), at('pronto', NOW + 2 * HOUR), at('mañana', NOW + 30 * HOUR),
    ], NOW);
    expect(keys(upcoming)).toEqual(['pronto', 'mañana', 'lejana']);
    expect(keys(overdue)).toEqual(['ayer', 'antigua']);
  });
  it('con el mismo cierre ordena por título y no confunde el 10 con el 2', () => {
    const { upcoming } = agenda([at('a', NOW + HOUR, 'Foro 10'), at('b', NOW + HOUR, 'Foro 2'), at('c', NOW + HOUR, 'Ensayo')], NOW);
    expect(keys(upcoming)).toEqual(['c', 'b', 'a']);
  });
  it('junta las actividades del mismo día, y la medianoche cuenta para el que termina', () => {
    const days = byDay([at('a', local(23, 8)), at('b', local(23, 23, 59)), at('c', local(24)), at('d', local(24, 0, 1))]);
    expect(days.map((day) => [day.start, keys(day.tasks)])).toEqual([[local(23), ['a', 'b', 'c']], [local(24), ['d']]]);
  });
  it('nombra el día por el calendario y no por las horas que faltan', () => {
    const now = local(22, 23, 55);
    expect(dayName(local(22, 1), now)).toBe('Hoy');
    expect(dayName(local(23, 0, 5), now)).toBe('Mañana');
    expect(dayName(local(21, 23, 59), now)).toBe('Ayer');
    expect(dayName(local(20), now)).toBe('Dom');
  });
});

describe('estado de entrega', () => {
  it('lo reconoce en la tabla de la página de la tarea', () => {
    const html = (status: string) => `<div class="submissionstatustable"><table><tr><th>Número del intento</th><td>1</td></tr>
      <tr class="x"><th scope="row">Estado de la entrega</th><td class="s"><div>${status}</div></td></tr></table></div>`;
    expect(isSubmitted(html('Enviado para calificar'))).toBe(true);
    for (const status of ['Borrador (no enviado)', 'No entregado', 'Reabierto']) expect(isSubmitted(html(status))).toBe(false);
    expect(isSubmitted('<p>Estado de la entrega: Enviado para calificar</p>')).toBe(false);
  });
});

describe('eventos', () => {
  const event = { id: 9, modulename: 'quiz', eventtype: 'close', timesort: NOW / 1000, activityname: 'Prueba &amp; repaso', url: `${BASE}/mod/quiz/view.php?id=41`, course: { fullname: 'B -- DATOS / SOFTWARE 2024' } };
  it('convierte un evento', () => {
    expect(taskFromEvent(event, BASE)).toMatchObject({ key: 'quiz-41-close', title: 'Prueba & repaso', course: 'Datos', dueAt: NOW });
  });
  it('descarta aperturas y eventos sin fecha, y no enlaza a otro sitio', () => {
    expect(taskFromEvent({ ...event, eventtype: 'open' }, BASE)).toBeNull();
    expect(taskFromEvent({ ...event, timesort: null }, BASE)).toBeNull();
    expect(taskFromEvent({ ...event, url: 'https://malo.test/mod/quiz/view.php?id=1' }, BASE)).toMatchObject({ key: 'quiz-evento9-close', url: `${BASE}/my/` });
  });
  it('encuentra la clave de sesión', () => {
    expect(findSesskey('M.cfg = {"wwwroot":"x","sesskey":"abc123XYZ"}')).toBe('abc123XYZ');
    expect(findSesskey('<a href="/login/logout.php?sesskey=abc123XYZ">')).toBe('abc123XYZ');
    expect(findSesskey('<p>')).toBeNull();
  });
});

describe('consulta con la sesión', () => {
  afterEach(() => vi.unstubAllGlobals());
  const HOME = '<script>M.cfg={"sesskey":"abc123XYZ"}</script><a href="/login/logout.php">Salir</a>';
  const reply = (body: BodyInit, url = `${BASE}/my/`) => Object.defineProperty(new Response(body), 'url', { value: url });
  const event = (id: number) => ({ id, modulename: 'forum', eventtype: 'due', timesort: NOW / 1000 + id, name: `F${id}`, url: `${BASE}/mod/forum/view.php?id=${id}` });

  it('recorre todas las páginas de eventos', async () => {
    const bodies: any[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      if (!init.body) return reply(HOME);
      const { args } = JSON.parse(String(init.body))[0];
      if (!args.limitnum) return reply('[{"error":true,"exception":{"errorcode":"invalidsesskey"}}]');
      bodies.push(args);
      const start = args.aftereventid ?? 0;
      const events = Array.from({ length: start ? 3 : 50 }, (_, index) => event(start + index + 1));
      return reply(JSON.stringify([{ error: false, data: { events, lastid: events.at(-1)!.id } }]));
    });
    expect(await fetchTasks(BASE, null, NOW)).toHaveLength(53);
    expect(bodies.map((args) => args.aftereventid)).toEqual([undefined, 50]);
  });
  it('reconoce una sesión cerrada por redirección, por la página que ve un visitante y por código', async () => {
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => (init.body ? reply('[{"error":true,"exception":{"errorcode":"invalidsesskey"}}]') : reply('<form>', `${BASE}/login/index.php`)));
    await expect(fetchTasks(BASE, null, NOW)).rejects.toBeInstanceOf(SessionExpiredError);
    vi.stubGlobal('fetch', async () => reply('{"sesskey":"abc123XYZ"}'));
    await expect(fetchTasks(BASE, null, NOW)).rejects.toBeInstanceOf(SessionExpiredError);
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) =>
      reply(init.body ? '[{"error":true,"exception":{"errorcode":"servicerequireslogin"}}]' : HOME));
    await expect(fetchTasks(BASE, null, NOW)).rejects.toBeInstanceOf(SessionExpiredError);
  });
  it('comprueba que en la dirección haya un Moodle', async () => {
    const answer = (body: string, status = 200) => vi.stubGlobal('fetch', async () => new Response(body, { status }));
    for (const code of ['servicerequireslogin', 'invalidsesskey']) {
      answer(`[{"error":true,"exception":{"errorcode":"${code}"}}]`);
      await checkSite(BASE);
    }
    for (const [body, status] of [['<h1>Hola</h1>', 200], ['<h1>No existe</h1>', 404], ['{"data":[]}', 200], ['[]', 200]] as const) {
      answer(body, status);
      await expect(checkSite(BASE)).rejects.toThrow('No se encontró un Moodle en esa dirección');
    }
  });
  it('avisa cuando no hay conexión o Moodle se queda a medias', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch'); });
    await expect(fetchTasks(BASE, null, NOW)).rejects.toThrow('No se pudo conectar');
    const halfway = () => new ReadableStream({ start: (body) => body.error(new DOMException('signal timed out', 'TimeoutError')) });
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => (init.body ? reply('[{"error":true,"exception":{"errorcode":"invalidsesskey"}}]') : reply(halfway())));
    await expect(fetchTasks(BASE, null, NOW)).rejects.toThrow('Moodle devolvió una respuesta que no se pudo leer');
  });
});

describe('qué sigue pendiente', () => {
  afterEach(() => vi.unstubAllGlobals());
  const at = (hours: number) => NOW / 1000 + hours * 3600;
  const event = (id: number, modulename: string, activityname: string, hours: number, action = {}) => ({
    id, modulename, eventtype: 'due', activityname, timesort: at(hours), url: `${BASE}/mod/${modulename}/view.php?id=${id}`,
    course: { id: 66, fullname: 'Móvil' }, action: { name: 'Añadir entrega', actionable: true, ...action },
  });
  const read = async (events: object[], over: Record<string, unknown> = {}) => {
    const services = { ...createCampus(BASE, NOW / 1000, {}), core_calendar_get_action_events_by_timesort: () => ({ events }), ...over };
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const { wsfunction = '', ...args } = Object.fromEntries(init.body as URLSearchParams);
      asked.push(wsfunction);
      return new Response(JSON.stringify(services[wsfunction]?.(args) ?? { exception: 'x', errorcode: 'invalidparameter', message: 'No' }));
    });
    const tasks = await fetchTasks(BASE, { token: 'k', userId: 56 }, NOW);
    return { titles: tasks.map((item) => item.title), asked };
  };

  it('quita lo vencido en lo que ya no hay nada que hacer', async () => {
    const { titles, asked } = await read([
      event(14, 'assign', 'No se entrega en línea', -40, { actionable: false }),
      event(15, 'assign', 'Calificada en clase', -72),
      event(16, 'assign', 'Calificada y con otro intento', -96),
      event(17, 'assign', 'Sin entregar', -20),
    ]);
    expect(titles).toEqual(['Sin entregar']);
    // Las tres que se comprueban son de la misma materia: sus notas se piden una vez.
    expect(asked).toEqual(['core_calendar_get_action_events_by_timesort', 'gradereport_user_get_grade_items']);
  });
  it('conserva lo que aún no vence, aunque todavía no abra', async () => {
    const { titles, asked } = await read([event(42, 'quiz', 'Abre mañana', 48, { actionable: false }), event(11, 'assign', 'Práctica', 72), event(31, 'forum', 'Foro', 5)]);
    expect(titles).toEqual(['Abre mañana', 'Práctica', 'Foro']);
    expect(asked).toHaveLength(1);
  });
  it('quita los foros vencidos que cerraron o en los que ya participaste', async () => {
    const forum = (cmid: number, extra = {}) => ({ id: cmid + 1000, cmid, cutoffdate: 0, ...extra });
    const thread = (discussion: number, userid: number, numreplies: number) => ({ discussion, userid, numreplies });
    const { titles } = await read([event(61, 'forum', 'Cerrado', -50), event(62, 'forum', 'Abriste un tema', -50), event(63, 'forum', 'Respondiste', -50), event(64, 'forum', 'Falta participar', -50)], {
      mod_forum_get_forums_by_courses: () => [forum(61, { cutoffdate: at(-48) }), forum(62), forum(63), forum(64, { cutoffdate: at(48) })],
      mod_forum_get_forum_discussions: ({ forumid }: any) => ({ discussions: { 1062: [thread(1, 90, 0), thread(2, 56, 0)], 1063: [thread(3, 90, 4)], 1064: [thread(4, 90, 1)] }[Number(forumid)] ?? [] }),
      mod_forum_get_discussion_posts: ({ discussionid }: any) => ({ posts: [{ author: { id: 90 } }, { author: { id: Number(discussionid) === 3 ? 56 : 57 } }] }),
    });
    expect(titles).toEqual(['Falta participar']);
  });
  it('comprueba si lo que ya se empezó está entregado', async () => {
    const { titles } = await read([event(12, 'assign', 'Entregada', 48, { name: 'Editar entrega' }), event(13, 'assign', 'Borrador', 90, { name: 'Editar entrega' })]);
    expect(titles).toEqual(['Borrador']);
  });
  it('ante la duda conserva la actividad', async () => {
    expect((await read([event(15, 'assign', 'Taller', -72)], { gradereport_user_get_grade_items: null })).titles).toEqual(['Taller']);
    expect((await read([event(61, 'forum', 'Foro', -50)], { mod_forum_get_forums_by_courses: null })).titles).toEqual(['Foro']);
    expect((await read([event(12, 'assign', 'Ensayo', 48, { name: 'Editar entrega' })], { mod_assign_get_submission_status: null })).titles).toEqual(['Ensayo']);
  });
});

describe('clave de acceso', () => {
  afterEach(() => vi.unstubAllGlobals());
  const KEY = 'f'.repeat(32);
  const launch = (scheme = 'moodlemobile') => `<a id="launchapp" href="${scheme}://token=${btoa(['a'.repeat(32), KEY, 'c'.repeat(64)].join(':::'))}">Abrir</a>`;
  const HOME = '<a href="/login/logout.php">Salir</a>';
  const reply = (body: string, url: string, init?: ResponseInit) => Object.defineProperty(new Response(body, init), 'url', { value: url });

  it('la encuentra en la página con la que Moodle abre su app', () => {
    expect(findKey(launch())).toBe(KEY);
    expect(findKey(launch('uleamapp'))).toBe(KEY);
    expect(findKey('<a href="moodlemobile://token=esto-no-es">')).toBeNull();
    expect(findKey(`<a href="moodlemobile://token=${btoa('a:::<b>')}">`)).toBeNull();
    expect(findKey(HOME)).toBeNull();
  });
  it('sin sesión no abre ninguna página: podría mandar la consulta a otro sitio o desviar a la app el siguiente inicio de sesión', async () => {
    const visited: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      visited.push(new URL(url).pathname);
      return reply('[{"error":true,"exception":{"errorcode":"servicerequireslogin"}}]', url);
    });
    await expect(requestAccess(BASE)).rejects.toBeInstanceOf(SessionExpiredError);
    expect(visited).toEqual(['/lib/ajax/service.php']);
  });
  it('la obtiene con la sesión, o devuelve null si ese Moodle no da claves', async () => {
    const answer = (page: string, status = 200) => vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (init.body) return reply('{"userid":56}', url);
      return url.includes('/launch.php') ? reply(page, url, { status }) : reply(HOME, url);
    });
    answer(launch());
    expect(await requestAccess(BASE)).toEqual({ token: KEY, userId: 56 });
    answer('El complemento no está activado', 404);
    expect(await requestAccess(BASE)).toBeNull();
    answer('', 503); // falla el servidor, y quizá sí las dé
    await expect(requestAccess(BASE)).rejects.toThrow('HTTP 503');
  });
  it('viaja en el cuerpo y sin cookies, con los datos como los espera PHP', async () => {
    let sent: [string, RequestInit] | undefined;
    vi.stubGlobal('fetch', async (...request: [string, RequestInit]) => {
      sent = request;
      return new Response('[]');
    });
    await withKey(BASE, KEY)('un_servicio', { options: [{ name: 'cmid', value: 11 }], all: true });
    const [url, init] = sent!;
    expect(url).not.toContain(KEY);
    expect(init.credentials).toBe('omit');
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({
      wstoken: KEY, wsfunction: 'un_servicio', 'options[0][name]': 'cmid', 'options[0][value]': '11', all: '1',
    });
  });
  it('reconoce cuándo ya no sirve y no lo confunde con otros errores', async () => {
    const answer = (errorcode: string) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ exception: 'x', errorcode, message: 'Detalle' })));
    const access = { token: KEY, userId: 56 };
    for (const code of ['invalidtoken', 'accessexception']) {
      answer(code);
      await expect(fetchTasks(BASE, access, NOW)).rejects.toBeInstanceOf(KeyRejectedError);
    }
    answer('invalidparameter');
    await expect(fetchTasks(BASE, access, NOW)).rejects.toThrow('Moodle no permitió la consulta: Detalle');
    answer('nopermissiontoviewgrades');
    await expect(fetchGrades(withKey(BASE, KEY), 56, 66)).rejects.toThrow('El docente no muestra las calificaciones de esta materia.');
  });
  it('lee el capítulo de un libro sin repetir su título', async () => {
    vi.stubGlobal('fetch', async () => new Response('<h3>2. Consultas</h3><div><h3>Flow</h3></div>', { headers: { 'Content-Type': 'text/html' } }));
    expect(await fetchChapter(BASE, KEY, `${BASE}/webservice/pluginfile.php/1/mod_book/chapter/2/index.html`)).toBe('<div><h3>Flow</h3></div>');
  });
  it('nunca sale hacia otro sitio al descargar un archivo', async () => {
    const fetcher = vi.fn(async () => new Response('contenido'));
    vi.stubGlobal('fetch', fetcher);
    await expect(fetchFile(BASE, KEY, 'https://malo.test/webservice/pluginfile.php/1/a.pdf')).rejects.toBeInstanceOf(MoodleError);
    expect(fetcher).not.toHaveBeenCalled();
    expect(await (await fetchFile(BASE, KEY, `${BASE}/pluginfile.php/1/a.pdf`)).text()).toBe('contenido');
    vi.stubGlobal('fetch', async () => new Response('{"errorcode":"invalidtoken"}', { headers: { 'Content-Type': 'application/json' } }));
    await expect(fetchFile(BASE, KEY, `${BASE}/pluginfile.php/1/a.pdf`)).rejects.toBeInstanceOf(KeyRejectedError);
  });
});

describe('materias', () => {
  const services = createCampus(BASE, NOW / 1000, {});
  const calls: string[] = [];
  const using = (over: Record<string, unknown> = {}): Call => async (method, args) => {
    calls.push(method);
    const service = { ...services, ...over }[method];
    if (!service) throw new KeyRejectedError();
    return service(args);
  };
  const call = using();

  it('separa las del periodo actual de las anteriores y pone la nota si la hay', async () => {
    const courses = await fetchCourses(call, NOW);
    expect(courses.filter((course) => !course.past).map(({ id, name, grade }) => [id, name, grade])).toEqual([
      [67, 'Base de Datos II', ''], [66, 'Desarrollo Móvil', '8,38'], [68, 'Ingeniería de Requisitos', ''],
    ]);
    expect(courses.filter((course) => course.past).map((course) => course.name)).toEqual(['Cálculo Diferencial', 'Curso de inglés']);
    const without = await fetchCourses(using({ gradereport_overview_get_course_grades: null }), NOW);
    expect(without).toHaveLength(5);
  });
  it('ordena el contenido, mete cada subsección en su sitio y no muestra lo oculto', async () => {
    const sections = await fetchSections(call, 66);
    expect(sections.map((section) => section.name)).toEqual(['General', 'Unidad 1: Interfaces', 'Unidad 2: Datos']);
    const items = sections.flatMap((section) => section.items);
    const find = (name: string) => items.find((item) => item.name === name);
    expect(items.map((item) => item.name).slice(5, 8)).toEqual(['Ejemplos de clase', 'Guía de estados', 'Práctica 3: App con Compose']);
    expect(find('Guía de estados')).toMatchObject({ group: 'Refuerzo', files: [{ name: 'guía.docx', size: 88_064 }] });
    expect(find('Práctica 3: App con Compose')).toMatchObject({ group: '', dueAt: NOW + 72 * HOUR, done: false });
    expect(find('Ensayo entregado')?.done).toBe(true);
    expect(find('Sala de Zoom')?.link).toBe('https://uleam.zoom.us/j/123');
    expect(find('Evaluación 2')?.locked).toBe('No disponible hasta que Evaluación 1 se complete');
    expect(find('Oculta para estudiantes')).toBeUndefined();
  });
  it('agrupa las notas por categoría y busca su nombre si Moodle no lo da', async () => {
    const { total, groups } = await fetchGrades(call, 56, 66);
    expect(total).toMatchObject({ value: '8,38', max: '10' });
    expect(groups.map((group) => [group.name, group.total?.value ?? '', group.items.map((item) => item.value)])).toEqual([
      ['', '', ['Presente']], ['Primer parcial', '9,50', ['9,50', '', '10,00', '9,75']], ['Segundo parcial', '7,25', ['7,25']],
    ]);
    expect(groups[0]!.items[0]!.max).toBe('');
    const unnamed = await fetchGrades(using({ gradereport_user_get_grades_table: null }), 56, 66);
    expect(unnamed.groups[1]!.name).toBe('Otras notas');
    expect(await fetchGrades(call, 56, 67)).toEqual({ total: undefined, groups: [] });
  });
  it('reúne lo que hay que saber de una tarea', async () => {
    const task = await fetchActivity(call, 56, 66, 'assign', 11, NOW);
    expect(task).toMatchObject({ name: 'Práctica 3: App con Compose', dueAt: NOW + 72 * HOUR, work: { state: 'new', open: true }, posts: [] });
    expect(task.facts).toEqual([
      { label: 'Con retraso', value: `hasta el ${dateTime(NOW + 96 * HOUR)}` },
      { label: 'Entrega', value: 'Hasta 2 archivos (.zip, .pdf) de máximo 20 MB y texto de máximo 200 palabras' },
    ]);
    expect(task.files.map((file) => file.name)).toEqual(['rúbrica.pdf', 'plantilla.docx']);
    const graded = await fetchActivity(call, 56, 66, 'assign', 12, NOW);
    expect(graded).toMatchObject({ work: { state: 'submitted', open: false, files: [{ name: 'ensayo.pdf' }] }, review: { value: '9,50', max: '10' } });
    expect(plain(graded.review!.text)).toBe('Muy buen trabajo. Falta citar la segunda fuente.');
    // De lo que guarda el anotador, solo el PDF que devuelve el docente.
    expect(graded.review!.files.map((file) => file.name)).toEqual(['ensayo corregido.pdf']);
    expect((await fetchActivity(call, 56, 66, 'assign', 13, NOW)).work).toMatchObject({ state: 'draft', open: true, text: '<p>Avance del informe.</p>' });
  });
  it('no dice «sin entregar» de lo que no se entrega en línea', async () => {
    const talk = await fetchActivity(call, 56, 66, 'assign', 14, NOW);
    expect(talk.work).toBeUndefined();
    expect(talk.facts).toEqual([{ label: 'Entrega', value: 'No se entrega en línea' }]);
  });
  it('da por terminada una tarea vencida que ya tiene nota', async () => {
    const inClass = await fetchActivity(call, 56, 66, 'assign', 15, NOW);
    expect(inClass).toMatchObject({ work: { state: 'graded', files: [] }, review: { value: '10,00' } });
    expect(inClass.facts).toEqual([{ label: 'Entrega', value: '1 archivo (documentos, .pdf)' }]);
    const again = await fetchActivity(call, 56, 66, 'assign', 16, NOW);
    expect(again).toMatchObject({ work: { state: 'graded', open: true, files: [{ name: 'proyecto.zip' }] }, review: { value: '9,75', text: '<p>Explicaciones claras.</p>' } });
    // Si todavía hay tiempo, el intento nuevo sigue pendiente.
    expect((await fetchActivity(call, 56, 66, 'assign', 16, NOW - 100 * HOUR)).work!.state).toBe('new');
  });
  it('lee cuestionarios, foros y páginas, y se conforma con lo básico de los demás', async () => {
    const quiz = await fetchActivity(call, 56, 66, 'quiz', 41, NOW);
    expect(quiz).toMatchObject({ dueAt: NOW + 30 * HOUR, review: { value: '7,25', max: '10' } });
    expect(quiz.facts).toEqual([{ label: 'Tiempo', value: '45 minutos' }, { label: 'Intentos', value: '2 permitidos' }]);
    expect((await fetchActivity(call, 56, 66, 'forum', 30, NOW)).posts.map((post) => [post.title, post.author, post.replies])).toEqual([['Cambio de aula', 'Ana Vélez', 2], ['Bienvenida', 'Ana Vélez', 0]]);
    expect((await fetchActivity(call, 56, 66, 'forum', 34, NOW)).posts.map((post) => post.author)).toEqual(['Luis Mera', 'Rosa Chávez', 'Tú', 'Iván Cedeño', 'Karla Zambrano', 'Pedro Macías', 'Sara Loor']);
    expect((await fetchActivity(call, 56, 66, 'page', 21, NOW)).text).toContain('corrutinas');
    expect(await fetchActivity(call, 56, 66, 'lesson', 44, NOW)).toMatchObject({ name: 'Lección: Room', text: '', facts: [], files: [] });
    await expect(fetchActivity(call, 56, 66, 'quiz', 999, NOW)).rejects.toThrow('ya no está disponible');
  });
  it('lee los capítulos de un libro y las respuestas de un foro', async () => {
    const book = await fetchActivity(call, 56, 66, 'book', 26, NOW);
    expect(book.files).toEqual([]);
    expect(book.chapters).toEqual([
      { title: 'Entidades', url: `${BASE}/webservice/pluginfile.php/26/mod_book/chapter/1/index.html` },
      { title: 'Consultas & relaciones', url: `${BASE}/webservice/pluginfile.php/26/mod_book/chapter/2/index.html` },
    ]);
    const replies = await fetchReplies(call, 54, 501);
    expect(replies.map((post) => [post.author, plain(post.text)])).toEqual([['Tú', '¿A la misma hora?'], ['Ana Vélez', 'Sí, a las 18:00.']]);
    expect(replies[1]!.files).toEqual([{ name: 'croquis.png', url: `${BASE}/webservice/pluginfile.php/30/mod_forum/attachment/702/croquis.png`, size: 20_480 }]);
  });
  it('solo usa servicios de lectura', () => {
    expect([...new Set(calls)].filter((method) => !/_get_/.test(method))).toEqual([]);
  });
});

describe('recordatorios', () => {
  it('avisa una vez por tarea y no repite', () => {
    const late = task({ dueAt: NOW + 5 * HOUR });
    const [due] = dueReminders([late], ALL, {}, NOW);
    expect(due!.keys).toHaveLength(2);
    const fired = Object.fromEntries(due!.keys.map((key) => [key, true as const]));
    expect(dueReminders([late], ALL, fired, NOW)).toEqual([]);
    expect(nextCheckAt([late], ALL, NOW)).toBe(NOW + 4 * HOUR);
  });
  it('vuelve a avisar si cambia la fecha', () => {
    const fired = markPast([task({ dueAt: NOW + 5 * HOUR })], ALL, {}, NOW);
    expect(dueReminders([task({ dueAt: NOW + 5.5 * HOUR })], ALL, fired, NOW)).toHaveLength(1);
  });
  it('respeta los desactivados y no avisa de lo vencido', () => {
    expect(dueReminders([task({ dueAt: NOW + 5 * HOUR })], { 24: false, 6: false, 1: true }, {}, NOW)).toEqual([]);
    expect(dueReminders([task({ dueAt: NOW - 1 })], ALL, {}, NOW)).toEqual([]);
    expect(nextCheckAt([], ALL, NOW)).toBeNull();
  });
  it('avisa también con la antelación que elija el estudiante', () => {
    const custom = { 24: false, 6: false, 1: false, custom: { on: true, amount: 3, unit: 'days' as const } };
    const item = task({ dueAt: NOW + 80 * HOUR });
    expect(nextCheckAt([item], custom, NOW)).toBe(NOW + 8 * HOUR);
    expect(dueReminders([item], custom, {}, NOW + 8 * HOUR)).toHaveLength(1);
    expect(dueReminders([item], { ...custom, custom: { ...custom.custom, on: false } }, {}, NOW + 8 * HOUR)).toEqual([]);
    expect(nextCheckAt([task({ dueAt: NOW + 5 * HOUR })], { ...custom, custom: { on: true, amount: 10, unit: 'minutes' } }, NOW)).toBe(NOW + 5 * HOUR - 600_000);
    // Si coincide con uno de los fijos no avisa dos veces.
    const [due] = dueReminders([task({ dueAt: NOW + 5 * HOUR })], { ...ALL, custom: { on: true, amount: 360, unit: 'minutes' } }, {}, NOW);
    expect(due!.keys).toHaveLength(2);
  });
  it('sin ningún aviso vuelve a mirar cuando cambia el foquito: un día antes y al vencer', () => {
    const next = (hours: number) => nextCheckAt([task({ dueAt: NOW + hours * HOUR })], { 24: false, 6: false, 1: false }, NOW);
    expect([next(80), next(5), next(-1)]).toEqual([NOW + 56 * HOUR, NOW + 5 * HOUR, null]);
  });
  it('olvida solo lo que ya venció', () => {
    const old = markPast([task({ dueAt: NOW - HOUR })], ALL, {}, NOW);
    const live = markPast([task({ dueAt: NOW + HOUR })], ALL, {}, NOW);
    expect(pruneFired({ ...old, ...live }, NOW)).toEqual(live);
  });
});

describe('Google Calendar', () => {
  const services = createCampus(BASE, NOW / 1000, {});
  const call: Call = async (method, args) => services[method](args);
  const open = (link: string) => {
    const url = new URL(link);
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    return Object.fromEntries(url.searchParams);
  };

  it('escribe el evento con todo lo que hay que saber y lo termina cuando vence', async () => {
    const item = task({ dueAt: NOW + 72 * HOUR });
    const event = open(eventLink(item, await fetchActivity(call, 56, 66, 'assign', 11, NOW)));
    expect(event).toMatchObject({ action: 'TEMPLATE', text: 'Vence: Práctica 3', dates: '20261225T143000Z/20261225T150000Z', crm: 'AVAILABLE' });
    const lines = event.details!.split('<br>');
    expect(lines.slice(0, 5)).toEqual(['Tarea · Móvil', `Vence: ${dueDate(item.dueAt)}`, `Con retraso: hasta el ${dateTime(NOW + 96 * HOUR)}`,
      'Entrega: Hasta 2 archivos (.zip, .pdf) de máximo 20 MB y texto de máximo 200 palabras', 'Archivos: rúbrica.pdf, plantilla.docx']);
    expect(lines).toContain('Pantalla con la lista de notas.');
    expect(lines.at(-1)).toBe(`<a href="${BASE}/mod/assign/view.php?id=11">Abrir en Moodle</a>`);
  });
  it('funciona sin el detalle, y ni un texto largo ni las etiquetas lo estropean', () => {
    expect(open(eventLink(task({ dueAt: NOW + 72 * HOUR }))).details!.split('<br>').slice(0, 3)).toEqual(['Tarea · Móvil', `Vence: ${dueDate(NOW + 72 * HOUR)}`, '']);
    const activity = { facts: [], files: [], text: `<p>Usen List&lt;String&gt; &amp; Map</p><p>${'ñandú '.repeat(2000)}</p>` } as unknown as Parameters<typeof eventLink>[1];
    const link = eventLink(task(), activity);
    expect(open(link).details).toContain('Usen List&lt;String&gt; &amp; Map<br>ñandú');
    expect(link.length).toBeLessThan(4000);
  });
  it('suscribe a Google al calendario de Moodle con una sola dirección', async () => {
    const { cid } = open(await subscriptionLink(call, `${BASE}/aula`, { token: 'secreta', userId: 56 }));
    expect(cid).toBe(`webcal://moodle.test/aula/calendar/export_execute.php?userid=56&authtoken=${'f'.repeat(40)}&preset_what=all&preset_time=recentupcoming`);
  });
});
