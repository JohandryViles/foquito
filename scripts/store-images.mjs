// Genera docs/tienda/*.png, las imágenes de la ficha: pantallas reales de la extensión con un semestre inventado.
// Usa la compilación de las pruebas: npx wxt build --mode e2e && node scripts/store-images.mjs
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { startFakeMoodle } from '../tests/fake-moodle.mjs';

const root = new URL('..', import.meta.url).pathname;
const extension = `${root}.output/chrome-mv3-e2e`;
const out = `${root}docs/tienda`;
mkdirSync(out, { recursive: true });

const COURSES = { 1: 'Desarrollo Móvil', 2: 'Base de Datos II', 3: 'Ingeniería de Requisitos', 4: 'Estadística' };
/** Hoy más `days`, a esa hora, en segundos. */
const at = (days, hours, minutes = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return Math.floor(date.setHours(hours, minutes, 0, 0) / 1000);
};
const TITLE = 'Práctica 4: Agenda de contactos';
const config = (plugin, options) => Object.entries(options).map(([name, value]) => ({ plugin, subtype: 'assignsubmission', name, value: String(value) }));
const assignment = {
  id: 1, cmid: 11, course: 1, name: TITLE, duedate: at(0, 23, 59), allowsubmissionsfromdate: 0, cutoffdate: 0, grade: 10, nosubmissions: 0, timelimit: 0, teamsubmission: 0,
  intro: '<h3>Objetivo</h3><p>Crear una agenda que guarde los contactos en el teléfono con <strong>Room</strong>.</p><ol><li>Lista con buscador.</li><li>Formulario para crear y editar.</li></ol>',
  introfiles: [], introattachments: [], configs: config('file', { enabled: 1, maxfilesubmissions: 1, maxsubmissionsizebytes: 20_971_520, filetypeslist: '.zip' }),
};
const grade = (id, itemname, itemmodule, categoryid, gradeformatted, feedback = '') =>
  ({ id, itemname, itemtype: 'mod', itemmodule, iteminstance: id, categoryid, cmid: id, gradeformatted, grademax: 10, feedback });
const total = (itemtype, iteminstance, gradeformatted) => ({ id: iteminstance, itemname: null, itemtype, iteminstance, categoryid: null, gradeformatted, grademax: 10, feedback: '' });
const row = (id, name) => ({ itemname: { id: `cat_${id}_56`, content: `<span>${name}</span>` } });

const moodle = await startFakeMoodle({
  core_course_get_enrolled_courses_by_timeline_classification: () => ({ courses: Object.entries(COURSES).map(([id, fullname]) => ({ id: Number(id), fullname, enddate: 0, startdate: 0 })) }),
  gradereport_overview_get_course_grades: () => ({ grades: [{ courseid: 1, grade: '9,10' }] }),
  core_course_get_contents: () => [{ id: 1, section: 0, name: 'General', summary: '', uservisible: true, modules: [
    { id: 11, modname: 'assign', name: TITLE, instance: 1, url: `${moodle.base}/mod/assign/view.php?id=11`, uservisible: true, visibleoncoursepage: 1, dates: [], completion: 0, contents: [] },
  ] }],
  mod_assign_get_assignments: () => ({ courses: [{ id: 1, assignments: [assignment] }] }),
  mod_assign_get_submission_status: () => ({ lastattempt: { submission: null, extensionduedate: 0, gradingstatus: 'notgraded', canedit: true, cansubmit: false } }),
  gradereport_user_get_grade_items: () => ({ usergrades: [{ userid: 56, gradeitems: [
    grade(21, 'Práctica 1: Primera pantalla', 'assign', 91, '9,50', '<p>Muy buen trabajo. Falta comentar el código.</p>'),
    grade(22, 'Práctica 2: Navegación', 'assign', 91, '10,00'),
    grade(23, 'Evaluación del primer parcial', 'quiz', 91, '8,75'),
    total('category', 91, '9,42'),
    grade(24, 'Práctica 3: Lista de notas', 'assign', 92, '9,25'),
    grade(11, TITLE, 'assign', 92, '-'),
    total('category', 92, '9,25'),
    total('course', 90, '9,33'),
  ] }] }),
  gradereport_user_get_grades_table: () => ({ tables: [{ tabledata: [row(90, 'Desarrollo Móvil'), row(91, 'Primer parcial'), row(92, 'Segundo parcial')] }] }),
});
const event = (id, course, kind, title, due) => ({ ...moodle.event(id, kind, kind === 'quiz' ? 'close' : 'due', title, due, 'Abrir'), course: { id: course, fullname: COURSES[course] } });
moodle.state.events = [
  event(11, 1, 'assign', TITLE, at(0, 23, 59)),
  event(12, 2, 'quiz', 'Cuestionario: Consultas SQL', at(1, 20)),
  event(13, 3, 'assign', 'Historias de usuario', at(1, 23, 59)),
  event(14, 4, 'assign', 'Taller: Distribución normal', at(6, 18)),
  event(15, 2, 'assign', 'Modelo entidad-relación', at(8, 18)),
];

const SCALE = 1.8;
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium', headless: true, locale: 'es-EC', deviceScaleFactor: SCALE, viewport: { width: 400, height: 409 },
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
context.setDefaultTimeout(8000);
const shots = {};
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const origin = `chrome-extension://${new URL(worker.url()).host}`;
  const page = await context.newPage();
  const shot = () => page.screenshot({ animations: 'disabled' });
  await page.goto(`${moodle.base}/entrar`);
  await page.goto(`${origin}/options.html?moodle=${moodle.base}`);
  await page.getByRole('button', { name: 'Aceptar y conectar' }).click();
  await page.getByText('Conectado.').waitFor();
  await page.getByLabel('Personalizado').first().check();
  await page.getByRole('heading', { name: 'Recordatorios' }).evaluate((title) => scrollBy(0, title.getBoundingClientRect().top - 20));
  shots.reminders = await shot();

  const open = (name) => page.getByRole('link', { name, exact: true }).click();
  await page.setViewportSize({ width: 400, height: 600 });
  await page.goto(`${origin}/popup.html`);
  await page.getByText('Taller: Distribución normal').waitFor();
  shots.tasks = await shot();
  await page.setViewportSize({ width: 400, height: 409 });
  await open(TITLE);
  await page.getByText('Formulario para crear y editar.').waitFor();
  shots.task = await shot();
  await page.setViewportSize({ width: 400, height: 600 });
  await page.goto(`${origin}/popup.html`);
  await open('Materias');
  await open('Desarrollo Móvil');
  await open('Calificaciones');
  await page.getByText('Evaluación del primer parcial').waitFor();
  shots.grades = await shot();
} finally {
  await context.close();
  moodle.close();
}

const NAVY = '#17354d';
const YELLOW = '#ffd24a';
const RED = '#ff7566';
const icon = readFileSync(new URL('icon.svg', import.meta.url), 'utf8');
const OFF = '--glass:none;--edge:#9fb2c0;--wire:#9fb2c0';
/** Los rayos de un foco prendido, alrededor del vidrio: centro en (64, 52) y radio 36. */
const rays = [-210, -170, -130, -90, -50, -10, 30].map((angle) => `<path d="M112 52h12" transform="rotate(${angle} 64 52)"/>`).join('');
/** El foco sin el cuadro que lo rodea en el ícono. */
const bulb = (colors, light) => `<div class="bulb" style="${colors}">${icon.replace(/<rect[^>]*>/, '').replace('</g>', `<g stroke="${light}" stroke-width="7">${rays}</g></g>`)}</div>`;
const screen = (background, title, text, picture) => `<body style="background:${background};color:${background === NAVY ? '#fff' : NAVY}">
  <div class="copy"><h1>${title}</h1><p>${text}</p></div><div class="brand">${icon}Foquito</div><img src="data:image/png;base64,${picture.toString('base64')}">`;
const state = (name, text, drawing) => `<div>${drawing}<h2>${name}</h2><p>${text}</p></div>`;
const images = {
  '1-pendientes': screen(YELLOW, 'Tus tareas de Moodle, sin entrar a Moodle', 'Arriba, lo primero que vence.', shots.tasks),
  '2-foco': `<body style="background:${NAVY};color:#fff"><h1 class="wide">Un foco en la barra te dice cómo vas</h1><div class="states">
    ${state('Apagado', 'Nada por entregar', bulb(OFF, 'none'))}${state('Prendido', 'Tienes algo por entregar', bulb('', YELLOW))}${state('En rojo', 'Algo vence en menos de 24 horas', bulb(`--glass:${RED}`, RED))}</div>`,
  '3-tarea': screen(NAVY, 'La tarea completa, sin abrir la página', 'Instrucciones, archivos, tu entrega y los comentarios.', shots.task),
  '4-notas': screen(YELLOW, 'Tus materias y tus notas', 'Con lo que comentó cada docente.', shots.grades),
  '5-recordatorios': screen(RED, 'Te avisa antes de que venza', 'Con la antelación que elijas.', shots.reminders),
  promo: `<body class="promo" style="background:${NAVY}">${bulb('', YELLOW)}`,
};
const browser = await chromium.launch();
for (const [name, body] of Object.entries(images)) {
  const size = name === 'promo' ? { width: 440, height: 280 } : { width: 1280, height: 800 };
  const page = await browser.newPage({ viewport: size });
  await page.setContent(`<!doctype html><style>
    body { margin: 0; height: 100vh; overflow: hidden; font: 28px/38px system-ui, sans-serif; }
    h1 { margin: 0 0 20px; font-size: 54px; line-height: 62px; letter-spacing: -.025em; text-wrap: balance; }
    p { margin: 0; text-wrap: balance; }
    .copy { position: absolute; left: 72px; top: 64px; width: 376px; }
    img { position: absolute; right: 56px; top: 64px; width: ${400 * SCALE}px; border-radius: 22px 22px 0 0; box-shadow: 0 12px 48px rgb(10 25 38 / .28); }
    .brand { position: absolute; left: 72px; bottom: 60px; display: flex; align-items: center; gap: 16px; font-size: 32px; font-weight: 700; letter-spacing: -.02em; }
    .brand svg { width: 68px; margin-left: -2px; }
    .wide { padding: 64px 72px 0; }
    .states { display: grid; grid-template-columns: repeat(3, 1fr); padding: 40px 40px 0; text-align: center; }
    .states h2 { margin: 24px 0 4px; font-size: 38px; line-height: 48px; }
    .states p { padding: 0 32px; }
    .bulb svg { display: block; width: 340px; margin: 0 auto; }
    .promo { display: grid; place-items: center; }
    /* La rosca es más corta que los rayos: así queda centrado a la vista. */
    .promo svg { width: 256px; padding-top: 18px; }
  </style>${body}`);
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} se sale`);
  await page.screenshot({ path: `${out}/${name}.png` });
}
await browser.close();
