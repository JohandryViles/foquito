// Moodle mínimo en 127.0.0.1 con lo que consulta la extensión.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createCampus } from './fake-campus.mjs';

const SESSKEY = 'abc123XYZ';
const HOUR = 3600;
const PICTURE = readFileSync(new URL('../public/icon/128.png', import.meta.url));

/** `replace`: servicios que responden otra cosa que el curso de las pruebas. */
export async function startFakeMoodle(replace = {}) {
  const now = Math.floor(Date.now() / 1000);
  const state = {
    loggedIn: false,
    /** La clave de acceso vigente, o null si este Moodle no da claves. Cambiarla anula la anterior. */
    key: 'a'.repeat(32),
    submitted: false,
    /** Mientras lo esté recibe consultas y no las contesta. */
    stuck: false,
    requests: 0,
    /** Las claves que han llegado, sean de este Moodle o no. */
    received: new Set(),
    /** Consultas por servicio. */
    calls: {},
    /** Lo que nunca debería pasar. */
    mistakes: [],
    events: [
      event(11, 'assign', 'due', 'Práctica 3: App con Compose', now + 72 * HOUR, 'Agregar entrega'),
      event(12, 'assign', 'due', 'Ensayo entregado', now + 48 * HOUR, 'Editar entrega'),
      event(13, 'assign', 'due', 'Informe en borrador', now + 90 * HOUR, 'Editar entrega'),
      event(41, 'quiz', 'open', 'Evaluación 1', now - HOUR, 'Intentar'),
      event(41, 'quiz', 'close', 'Evaluación 1', now + 30 * HOUR, 'Intentar'),
      event(31, 'forum', 'due', 'Foro &amp; debate', now - 50 * HOUR, 'Participar'),
      // Moodle también da por pendiente lo que ya no se puede entregar y lo que se calificó en clase.
      event(14, 'assign', 'due', 'Exposición oral', now - 40 * HOUR, 'Agregar entrega', false),
      event(15, 'assign', 'due', 'Taller en clase', now - 72 * HOUR, 'Agregar entrega'),
    ],
  };
  let services;
  const calendar = ({ timesortfrom }) => {
    const events = state.events.filter((item) => item.timesort >= timesortfrom).sort((a, b) => a.timesort - b.timesort);
    return { events, firstid: events[0]?.id, lastid: events.at(-1)?.id };
  };
  const server = createServer(async (request, response) => {
    state.requests++;
    if (state.stuck) return;
    const url = new URL(request.url, 'http://x');
    const send = (status, type, body) => response.writeHead(status, { 'Content-Type': type }).end(body);
    const json = (value) => send(200, 'application/json; charset=utf-8', JSON.stringify(value));
    const html = (body) => send(200, 'text/html; charset=utf-8', body);
    const shell = (body) => html(`<script>var M = {}; M.cfg = {"sesskey":"${SESSKEY}"};</script><a href="/login/logout.php">Salir</a>${body}`);
    let body = '';
    for await (const chunk of request) body += chunk;
    const signedIn = state.loggedIn && /MoodleSession=ok/.test(request.headers.cookie ?? '');
    if (state.key && request.url.includes(state.key)) state.mistakes.push(`la clave salió en una dirección: ${url.pathname}`);

    // Con la clave de acceso: sin cookies.
    if (url.pathname.startsWith('/webservice/')) {
      const { wstoken, token, wsfunction, moodlewsrestformat, ...fields } = Object.fromEntries(new URLSearchParams(body));
      state.received.add(wstoken ?? token);
      if (request.headers.cookie) state.mistakes.push('una consulta con clave llevó cookies');
      if (!state.key || (wstoken ?? token) !== state.key) return json({ exception: 'moodle_exception', errorcode: 'invalidtoken', message: 'Ficha no válida' });
      if (url.pathname.startsWith('/webservice/pluginfile.php/')) {
        if (url.pathname.endsWith('.png')) return send(200, 'image/png', PICTURE);
        if (url.pathname.endsWith('/2/index.html')) return html('<h3>2. Consultas &amp; relaciones</h3><div class="no-overflow"><p>Una consulta devuelve un <code>Flow</code>.</p><p><img src="esquema.png" alt="Esquema"></p></div>');
        return url.pathname.endsWith('.pdf') ? send(200, 'application/pdf', pdf('Documento de prueba')) : send(200, 'application/octet-stream', 'contenido');
      }
      const service = { ...services, core_calendar_get_action_events_by_timesort: calendar }[wsfunction];
      state.calls[wsfunction] = (state.calls[wsfunction] ?? 0) + 1;
      if (!service) return json({ exception: 'webservice_access_exception', errorcode: 'accessexception', message: 'Excepción de control de acceso' });
      return json(service(nest(fields)));
    }

    // Con la sesión del navegador.
    if (url.pathname === '/entrar') {
      // Como la cookie de Moodle: HttpOnly y SameSite=Lax.
      state.loggedIn = true;
      return response.writeHead(303, { Location: '/my/', 'Set-Cookie': 'MoodleSession=ok; Path=/; HttpOnly; SameSite=Lax' }).end();
    }
    if (url.pathname === '/login/index.php') return html(`<script>var M = {}; M.cfg = {"sesskey":"${SESSKEY}"};</script><form></form>`);
    if (!signedIn && url.pathname === '/lib/ajax/service.php') return json([{ error: true, exception: { errorcode: 'servicerequireslogin' } }]);
    if (!signedIn) {
      // Moodle recuerda este intento y desvía a la app del teléfono el siguiente inicio de sesión.
      if (url.pathname === '/admin/tool/mobile/launch.php') state.mistakes.push('se pidió la clave sin sesión');
      return response.writeHead(303, { Location: '/login/index.php' }).end();
    }
    if (url.pathname === '/my/') return shell('<h1>Área personal</h1>');
    if (url.pathname === '/admin/tool/mobile/launch.php') {
      if (!state.key) return send(404, 'text/html; charset=utf-8', '<a href="/login/logout.php">Salir</a>El complemento no está activado');
      return shell(`<a id="launchapp" href="moodlemobile://token=${btoa(['b'.repeat(32), state.key, 'c'.repeat(64)].join(':::'))}">Abrir la app</a>`);
    }
    if (url.pathname === '/mod/assign/view.php') {
      const status = url.searchParams.get('id') === '12' ? 'Enviado para calificar' : 'Borrador (no enviado)';
      return shell(`<div class="submissionstatustable"><table><tr><th>Estado de la entrega</th><td>${status}</td></tr></table></div>`);
    }
    if (url.pathname === '/lib/ajax/service.php' && request.method === 'POST') {
      const [{ methodname, args }] = JSON.parse(body);
      if (url.searchParams.get('sesskey') !== SESSKEY) return json([{ error: true, exception: { errorcode: 'invalidsesskey' } }]);
      if (methodname === 'core_calendar_get_action_events_by_timesort') return json([{ error: false, data: calendar(args) }]);
      state.mistakes.push(`${methodname} no se puede usar con la sesión`);
      return json([{ error: true, exception: { errorcode: 'servicenotavailable' } }]);
    }
    shell('<h1>Otra página</h1>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  services = { ...createCampus(base, now, state), ...replace };
  function event(id, modulename, eventtype, activityname, timesort, action, actionable = true) {
    return { id: id * 10 + (eventtype === 'open' ? 1 : 0), modulename, eventtype, activityname, name: activityname, timesort,
      course: { id: 66, fullname: 'A -- DESARROLLO MÓVIL / SOFTWARE 2024' }, action: { name: action, actionable },
      get url() { return `${base}/mod/${modulename}/view.php?id=${id}`; } };
  }
  return { base, state, event, close: () => { server.closeAllConnections(); server.close(); } };
}

/** a[0][b]=c → { a: [{ b: 'c' }] }, como hace PHP. */
function nest(fields) {
  const root = {};
  for (const [name, value] of Object.entries(fields)) {
    const path = name.split(/\[|\]\[?/).filter(Boolean);
    path.reduce((node, key, index) => (index === path.length - 1 ? (node[key] = value) : (node[key] ??= /^\d+$/.test(path[index + 1]) ? [] : {})), root);
  }
  return root;
}

/** El PDF válido más corto que muestra un texto. */
function pdf(text) {
  const stream = `BT /F1 32 Tf 60 700 Td (${text}) Tj ET`;
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${stream.length}>>stream\n${stream}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const at = out.length;
    out += `${index + 1} 0 obj${object}endobj\n`;
    return at;
  });
  return `${out}xref\n0 6\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${out.length}\n%%EOF`;
}
