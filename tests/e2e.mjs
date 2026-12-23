// Recorre la extensión compilada en un navegador real contra el Moodle falso.
// BROWSER_PATH=/usr/bin/brave usa otro navegador; SHOTS=carpeta guarda capturas.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { startFakeMoodle } from './fake-moodle.mjs';

const extension = fileURLToPath(new URL('../.output/chrome-mv3-e2e', import.meta.url));
const profile = await mkdtemp(join(tmpdir(), 'foquito-e2e-'));
const moodle = await startFakeMoodle();
let other;
/** Un sitio cualquiera, que no es un Moodle. */
const stranger = createServer((_request, response) => response.end('<h1>Hola</h1>')).listen(0, '127.0.0.1');
const context = await chromium.launchPersistentContext(profile, {
  ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chromium' }),
  headless: true, acceptDownloads: true, locale: 'es-EC',
  // En Linux, para que los avisos de la prueba no salgan en el escritorio.
  env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: 'unix:path=/dev/null' },
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
context.setDefaultTimeout(8000);
// Ninguna pantalla debe escribir errores, salvo los que esta prueba provoca: fallos de red y contenido bloqueado.
const errors = [];
context.on('console', (message) => message.type() === 'error' && !/Failed to load resource|Content Security Policy/.test(message.text()) && errors.push(message.text()));
context.on('weberror', (error) => errors.push(error.error().stack));
// Espera a que algo se cumpla, sin quedarse colgada si nunca pasa.
const until = async (what, check, seconds = 8) => {
  for (const limit = Date.now() + seconds * 1000; !(await check());) {
    assert.ok(Date.now() < limit, `no pasó a tiempo: ${what}`);
    await new Promise((done) => setTimeout(done, 100));
  }
};
const step = (text) => console.log(`✓ ${text}`);
const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: join(process.env.SHOTS, `${name}.png`), fullPage: true });

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const origin = `chrome-extension://${new URL(worker.url()).host}`;
  // Lo guardado va cifrado con una clave que custodia el navegador.
  const stored = () => worker.evaluate(async () => {
    const answer = (request) => new Promise((done, fail) => { request.onsuccess = () => done(request.result); request.onerror = () => fail(request.error); });
    const database = await answer(indexedDB.open('foquito'));
    const key = await answer(database.transaction('keys').objectStore('keys').get('data'));
    database.close();
    const open = async ([name, text]) => {
      const bytes = Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
      return [name, JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12))))];
    };
    return { hasKey: !!key, ...Object.fromEntries(await Promise.all(Object.entries(await chrome.storage.local.get()).map(open))) };
  });
  const badge = () => worker.evaluate(() => chrome.action.getBadgeText({}));
  // El navegador no deja preguntar qué ícono hay. Esperar al de verdad descubre además si falta el archivo.
  await worker.evaluate(() => {
    for (const api of new Set([globalThis.browser, chrome])) {
      const setIcon = api?.action.setIcon.bind(api.action);
      if (setIcon) api.action.setIcon = (details) => setIcon(details).then(() => { globalThis.bulb = details.path[16]; });
    }
  });
  const bulb = () => worker.evaluate(async () => [globalThis.bulb, await chrome.action.getTitle({})]);
  const notices = () => worker.evaluate(() => new Promise((done) => chrome.notifications.getAll((all) => done(Object.keys(all)))));

  assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().action.default_icon[16]), 'icon/off-16.png');
  const installed = () => context.pages().find((page) => page.url() === `${origin}/options.html`);
  await until('los ajustes, que se abren solos al instalar', installed);
  const options = installed();
  assert.deepEqual((await worker.evaluate(() => chrome.permissions.getAll())).origins.sort(), ['http://127.0.0.1/*', 'https://aulavirtualmoodle.uleam.edu.ec/*']);
  // Las normas de Chrome: antes de leer nada, decir qué datos se usan y que el estudiante lo acepte.
  const accept = options.getByRole('button', { name: 'Aceptar y conectar' });
  await accept.waitFor();
  for (const said of ['Tus tareas, materias, entregas, foros, comentarios y calificaciones', 'Tu número de usuario y la clave', 'se guardan cifrados en este navegador']) await options.getByText(said).waitFor();
  assert.equal(await options.getByRole('link', { name: 'Política de privacidad' }).first().getAttribute('href'), 'https://github.com/JohandryViles/foquito/blob/main/PRIVACIDAD.md');
  await shot(options, 'consentimiento');
  assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get()), {});
  const address = options.getByLabel('Dirección de tu Moodle');
  assert.equal(await address.inputValue(), 'https://aulavirtualmoodle.uleam.edu.ec');
  await address.fill('esto no es una dirección');
  await accept.click();
  await options.getByText('Escribe una dirección válida').waitFor();
  await address.fill(moodle.base);
  assert.equal(moodle.state.requests, 0);
  step('antes de leer nada explica qué datos usa y espera a que se acepte');

  await accept.click();
  await options.getByText('No hay una sesión de Moodle abierta').waitFor();
  assert.equal(await badge(), '!');
  assert.deepEqual(await bulb(), ['/icon/off-16.png', 'Foquito: no se pudo leer Moodle']);
  // En un navegador recién instalado la extensión no está fijada.
  await options.getByText('fíjalo en la barra').waitFor();
  assert.deepEqual(moodle.state.mistakes, []);
  step('sin sesión lo explica, no inventa pendientes y no pide la clave');

  const site = await context.newPage();
  await site.goto(`${moodle.base}/entrar`);
  const comeBack = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await comeBack(options);
  await options.getByText('Conectado.').waitFor();
  await options.getByText('No tendrás que volver a iniciar sesión').waitFor();
  await options.getByText('Johandry Viles').waitFor();
  const bread = options.getByRole('link', { name: 'Invítame un pan' });
  assert.deepEqual([await bread.getAttribute('href'), await bread.getAttribute('target')], ['https://paypal.me/Johandry1601', '_blank']);
  assert.deepEqual((await stored()).access, { token: moodle.state.key, userId: 56 });
  const onDisk = JSON.stringify(await worker.evaluate(() => chrome.storage.local.get()));
  for (const secret of [moodle.state.key, 'Evaluación 1', 'baseUrl']) assert.ok(!onDisk.includes(secret), `${secret} se guardó sin cifrar`);
  assert.equal(await badge(), '4');
  assert.deepEqual(await bulb(), ['/icon/16.png', 'Foquito: 4 pendientes']);
  await shot(options, 'ajustes');
  // Desde aquí la sesión está cerrada: todo lo que sigue funciona solo con la clave.
  moodle.state.loggedIn = false;
  step('al volver de iniciar sesión se conecta y cuenta 4 pendientes');

  const popup = await context.newPage();
  await popup.setViewportSize({ width: 400, height: 580 });
  await popup.goto(`${origin}/popup.html`);
  await popup.getByRole('button', { name: 'Actualizar', exact: true }).waitFor();
  const titles = ['Evaluación 1', 'Práctica 3: App con Compose', 'Informe en borrador', 'Foro & debate'];
  assert.deepEqual(await popup.locator('li a').allTextContents(), titles);
  assert.deepEqual(await popup.locator('section', { hasText: 'Vencidas' }).locator('li a').allTextContents(), ['Foro & debate']);
  const coffee = popup.getByRole('link', { name: 'Invítame un café' });
  assert.deepEqual([await coffee.getAttribute('href'), await coffee.getAttribute('target')], ['https://paypal.me/Johandry1601', '_blank']);
  await shot(popup, 'popup');
  step('pone arriba lo próximo a vencer y omite lo entregado, lo calificado en clase y lo que ya no se puede entregar');

  // La pantalla cambia un instante después del clic.
  const press = async (target) => { await target.click(); await popup.evaluate(() => new Promise((done) => setTimeout(done))); };
  const go = (name) => press(popup.getByRole('link', { name, exact: true }));
  const back = () => press(popup.getByRole('button', { name: 'Volver' }));
  const text = async (selector) => (await popup.locator(selector).allInnerTexts()).join('\n').replace(/\s+/g, ' ');
  const tabs = context.pages().length;
  await popup.locator('li').nth(1).click({ position: { x: 200, y: 50 } });
  await popup.getByText('Construir una aplicación de notas').waitFor();
  assert.equal(await coffee.count(), 0); // En una tarea el pie es para entregarla.
  const facts = await text('dl');
  for (const fact of ['Estado Sin entregar', 'quedan 2 días y 23 horas', 'Con retraso hasta el', 'Hasta 2 archivos (.zip, .pdf) de máximo 20 MB']) assert.ok(facts.includes(fact), `${fact} en ${facts}`);
  assert.equal(await popup.locator('.html li').count(), 3);
  assert.equal(await popup.getByRole('link', { name: 'https://github.com/android/compose-samples', exact: true }).getAttribute('target'), '_blank');
  assert.equal(await popup.getByRole('link', { name: `${moodle.base}/mod/page/view.php?id=21`, exact: true }).getAttribute('href'), '#/actividad/66/page/21');
  assert.deepEqual(await popup.locator('.files .link, .files a').allTextContents(), ['rúbrica.pdf', 'plantilla.docx']);
  await popup.waitForFunction(() => document.querySelector('.html img')?.naturalWidth === 128);
  assert.equal(await popup.getByRole('link', { name: 'Entregar en Moodle' }).getAttribute('href'), `${moodle.base}/mod/assign/view.php?id=11`);
  assert.equal(context.pages().length, tabs);
  await shot(popup, 'tarea');
  step('toda la fila abre la tarea dentro de la extensión, con instrucciones, imágenes y archivos');

  const [viewer] = await Promise.all([context.waitForEvent('page'), popup.locator('.files a').click()]);
  await viewer.locator('iframe[title="rúbrica.pdf"]').waitFor();
  assert.ok((await viewer.locator('iframe').getAttribute('src')).startsWith(`blob:${origin}/`));
  const saved = async (page, action) => {
    const [download] = await Promise.all([page.waitForEvent('download'), action()]);
    return { name: download.suggestedFilename(), body: await readFile(await download.path(), 'utf8') };
  };
  const pdf = await saved(viewer, () => viewer.getByRole('button', { name: 'Descargar' }).click());
  assert.equal(pdf.name, 'rúbrica.pdf');
  assert.ok(pdf.body.startsWith('%PDF-'));
  await viewer.close();
  assert.deepEqual(await saved(popup, () => popup.getByRole('button', { name: 'plantilla.docx' }).click()), { name: 'plantilla.docx', body: 'contenido' });
  step('abre los PDF en una pestaña y descarga los demás archivos con su nombre');

  await popup.getByRole('link', { name: 'foro de dudas' }).click();
  await popup.getByText('¿Qué patrón prefieren?').waitFor();
  await back();
  await popup.getByText('Construir una aplicación de notas').waitFor();
  await back();
  await popup.getByRole('button', { name: 'Actualizar', exact: true }).waitFor();
  step('un enlace a otra actividad se queda en la extensión y «Volver» deshace el camino');

  await go('Materias');
  await popup.getByRole('link', { name: 'Desarrollo Móvil' }).waitFor();
  assert.deepEqual(await popup.locator('main > ul a').allTextContents(), ['Base de Datos II', 'Desarrollo Móvil', 'Ingeniería de Requisitos']);
  assert.ok((await text('main > ul')).includes('Desarrollo Móvil 3 por entregar · la próxima el'));
  assert.equal(await popup.getByRole('link', { name: 'Cálculo Diferencial' }).isVisible(), false);
  assert.ok(await coffee.isVisible());
  await shot(popup, 'materias');
  await go('Desarrollo Móvil');
  assert.deepEqual(await popup.locator('.day a').allTextContents(), titles.slice(0, 3));
  await popup.getByText('Unidad 1: Interfaces').click();
  await shot(popup, 'materia');
  await go('Lectura: corrutinas');
  await popup.getByText('Las corrutinas simplifican').waitFor();
  step('navega de las materias a su contenido');

  // La página trae código, un enlace con código, una imagen espía y un estilo que oculta todo.
  const outside = [];
  context.on('request', (request) => /^https?:/.test(request.url()) && !request.url().startsWith(moodle.base) && outside.push(request.url()));
  await popup.reload();
  await popup.getByText('Las corrutinas simplifican').waitFor();
  await popup.waitForTimeout(300);
  assert.equal(await popup.evaluate(() => window.hacked), undefined);
  assert.equal(await popup.locator('.html [onclick], .html script, .html style, .html iframe, a[href^="javascript"]').count(), 0);
  assert.deepEqual(outside, []);
  assert.ok((await text('.html')).startsWith('Tema 1 Tema 2 Las corrutinas'));
  assert.equal(await popup.getByRole('link', { name: 'Ver video en youtube.com' }).getAttribute('href'), 'https://www.youtube.com/watch?v=abc123XYZ_-');
  assert.equal(await popup.getByRole('link', { name: 'Imagen de otro sitio' }).getAttribute('href'), 'https://externo.test/pixel.png');
  assert.equal(await popup.getByRole('link', { name: 'Sitio de la universidad' }).getAttribute('href'), 'https://www.uleam.edu.ec/');
  step('el contenido de los docentes no ejecuta código ni carga nada de otros sitios');

  await back();
  await popup.getByText('Unidad 1: Interfaces').click();
  await popup.locator('details[open]').getByRole('link', { name: 'Ensayo entregado' }).click();
  await popup.getByText('Muy buen trabajo').waitFor();
  assert.ok((await text('dl')).includes('Calificación 9,50 / 10'));
  assert.deepEqual(await popup.locator('.files a').allTextContents(), ['ensayo corregido.pdf', 'ensayo.pdf']);
  await back();
  assert.equal(await popup.locator('details[open]').count(), 1);
  await popup.getByText('Unidad 2: Datos').click();
  await go('Manual de Room');
  await popup.getByText('Consultas & relaciones').click();
  await popup.getByText('Una consulta devuelve un Flow').waitFor();
  await popup.waitForFunction(() => document.querySelector('.html img')?.naturalWidth === 128);
  await shot(popup, 'libro');
  await back();
  await go('Exposición oral');
  await popup.getByText('No se entrega en línea').waitFor();
  assert.ok(!(await text('dl')).includes('Sin entregar'));
  assert.equal(await popup.getByRole('link', { name: 'Entregar en Moodle' }).count(), 0);
  await back();
  await go('Proyecto por intentos');
  await popup.getByText('Explicaciones claras.').waitFor();
  assert.ok((await text('dl')).startsWith('Estado Calificada Venció'));
  assert.deepEqual(await popup.locator('.files .link').allTextContents(), ['proyecto.zip']);
  assert.equal(await popup.getByRole('link', { name: 'Entregar en Moodle' }).count(), 0);
  await shot(popup, 'calificada');
  await back();
  await go('Presentaciones');
  await popup.getByText('Hola, soy Luis Mera.').waitFor();
  assert.equal(await popup.locator('details').count(), 7);
  assert.equal(await popup.locator('details[open]').count(), 1);
  await popup.getByText('Tú · ').click();
  await popup.getByText('Hola, soy Estudiante de Prueba.').waitFor();
  await shot(popup, 'foro-largo');
  await back();
  step('da por terminado lo calificado y muestra un foro largo como una lista');

  await popup.getByText('General', { exact: true }).click();
  await go('Avisos');
  await popup.getByText('2 respuestas').click();
  await popup.getByText('Sí, a las 18:00.').waitFor();
  assert.deepEqual(await popup.locator('article article a').allTextContents(), ['croquis.png']);
  await shot(popup, 'foro');
  await back();
  step('lee los libros por capítulos y las respuestas de los foros');

  await go('Calificaciones');
  await popup.getByText('Primer parcial').waitFor();
  assert.equal(await text('main'), ['Total 8,38 / 10', 'Asistencia Presente', 'Primer parcial 9,50 / 10', 'Ensayo entregado 9,50 / 10', 'Muy buen trabajo. Falta citar la segunda fuente.',
    'Práctica 3: App con Compose – / 10', 'Taller en clase 10,00 / 10', 'Proyecto por intentos 9,75 / 10', 'Explicaciones claras.', 'Segundo parcial 7,25 / 10', 'Evaluación 1 7,25 / 10'].join(' '));
  await shot(popup, 'calificaciones');
  await back();
  await popup.getByRole('link', { name: 'Pendientes' }).waitFor();
  await go('Pendientes');
  step('muestra las calificaciones por categoría');

  assert.deepEqual(await notices(), []);
  const alarms = await worker.evaluate(() => chrome.alarms.getAll());
  const next = alarms.find((alarm) => alarm.name === 'reminder');
  assert.ok(Math.abs(next.scheduledTime - (Date.now() + 6 * 3_600_000)) < 60_000);
  assert.equal(alarms.find((alarm) => alarm.name === 'sync').periodInMinutes, 30);
  step('no avisa de golpe al configurar y programa el siguiente recordatorio');

  const refresh = async () => {
    const before = (await stored()).snapshot.updatedAt;
    await popup.getByRole('button', { name: 'Actualizar', exact: true }).click();
    await popup.getByRole('button', { name: 'Actualizar', exact: true }).waitFor();
    return before;
  };
  moodle.state.events.push(moodle.event(50, 'assign', 'due', 'Entrega urgente', Math.floor(Date.now() / 1000) + 3000, 'Agregar entrega'));
  await refresh();
  assert.deepEqual(await notices(), ['assign-50-due']);
  assert.deepEqual(await bulb(), ['/icon/urgent-16.png', 'Foquito: 5 pendientes, algo vence en menos de 24 horas']);
  // Pulsar el aviso: abre la tarea en la extensión y lo quita.
  const [opened] = await Promise.all([context.waitForEvent('page'), worker.evaluate(() => chrome.notifications.onClicked.dispatch('assign-50-due'))]);
  assert.equal(opened.url(), `${origin}/popup.html#/actividad/66/assign/50`);
  await opened.close();
  await refresh();
  assert.deepEqual(await notices(), []);
  step('avisa una sola vez de una tarea que cierra pronto y al pulsarlo la abre en la extensión');

  const added = moodle.state.events.pop();
  // Una alarma real despierta la sincronización y dispara el aviso.
  moodle.state.events.push({ ...added, url: added.url, timesort: Math.floor(Date.now() / 1000) + 3603 });
  await refresh();
  await worker.evaluate(() => new Promise((done) => chrome.notifications.getAll((all) => { Object.keys(all).forEach((id) => chrome.notifications.clear(id)); done(); })));
  await until('el aviso de la alarma', async () => (await notices()).length, 40);
  assert.deepEqual(await notices(), ['assign-50-due']);
  step('la alarma da el recordatorio de 1 hora tras cambiar la fecha');

  moodle.state.events.pop();
  await refresh();
  assert.equal((await stored()).snapshot.tasks.length, 4);
  assert.deepEqual(await bulb(), ['/icon/16.png', 'Foquito: 4 pendientes']);
  step('una tarea entregada desaparece');

  const all = moodle.state.events.splice(0);
  await refresh();
  await popup.getByText('Todo al día').waitFor();
  assert.equal(await badge(), '');
  assert.deepEqual(await bulb(), ['/icon/off-16.png', 'Foquito: nada por entregar']);
  moodle.state.events.push(...all);
  await refresh();
  assert.deepEqual(await bulb(), ['/icon/16.png', 'Foquito: 4 pendientes']);
  step('el foquito se apaga sin nada por entregar, se prende con algo y se pone en rojo si vence pronto');

  // Google no se abre de verdad: basta con ver qué dirección se iba a abrir.
  const google = async (page, name) => {
    await page.evaluate(() => {
      for (const api of [globalThis.browser, chrome]) if (api) api.tabs.create = async ({ url }) => { window.opened = url; };
    });
    await page.getByRole('button', { name }).click();
    const link = new URL(await (await page.waitForFunction(() => window.opened)).jsonValue());
    assert.equal(link.origin + link.pathname, 'https://calendar.google.com/calendar/render');
    return Object.fromEntries(link.searchParams);
  };
  const event = await google(popup, 'Añadir Evaluación 1 a Google Calendar');
  assert.equal(event.text, 'Vence: Evaluación 1');
  for (const part of ['Cuestionario · Desarrollo Móvil', 'Intentos: 2 permitidos', 'Entra lo visto en la unidad 1.', `${moodle.base}/mod/quiz/view.php?id=41`]) assert.ok(event.details.includes(part), `${part} en ${event.details}`);
  const { cid } = await google(options, 'Añadir todo a Google Calendar');
  assert.equal(cid, `${moodle.base.replace('http:', 'webcal:')}/calendar/export_execute.php?userid=56&authtoken=${'f'.repeat(40)}&preset_what=all&preset_time=recentupcoming`);
  step('abre Google Calendar con una actividad ya escrita, o con todas para aceptarlas de una vez');

  await options.getByLabel('24 horas antes').uncheck();
  await options.getByLabel('6 horas antes').uncheck();
  await until('los dos recordatorios apagados', async () => JSON.stringify((await stored()).settings.reminders) === '{"1":true,"6":false,"24":false}');
  step('desactiva dos recordatorios seguidos sin perder ninguno');

  // Lo que más pronto vence lo hace en 30 horas. Aun sin el aviso de 24 se vuelve a mirar entonces: el foquito se pone en rojo.
  const nextIn = (hours) => until(`volver a mirar en ${hours} horas`, async () => {
    const alarm = await worker.evaluate(() => chrome.alarms.get('reminder'));
    return Math.abs(alarm.scheduledTime - Date.now() - hours * 3_600_000) < 60_000;
  });
  await nextIn(6);
  const shown = await notices();
  await options.getByLabel('Personalizado').check();
  await options.getByLabel('Cantidad').fill('');
  await options.getByLabel('Cantidad').fill('28');
  await options.getByLabel('Unidad').selectOption('horas');
  await nextIn(2);
  // El navegador puede haber retirado los de antes: lo que no debe haber es ninguno nuevo.
  assert.deepEqual((await notices()).filter((id) => !shown.includes(id)), []);
  await shot(options, 'recordatorio-personalizado');
  const size = options.viewportSize();
  await options.setViewportSize({ width: 320, height: 700 });
  assert.ok(await options.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'los ajustes se salen de una ventana estrecha');
  await shot(options, 'ajustes-estrecho');
  await options.setViewportSize(size);
  await options.reload();
  assert.equal(await options.getByLabel('Cantidad').inputValue(), '28');
  assert.equal(await options.getByLabel('Unidad').inputValue(), 'hours');
  step('avisa también con la antelación que elige el estudiante');

  moodle.state.key = 'd'.repeat(32); // caduca la anterior
  await refresh();
  await popup.getByText('Moodle pide que vuelvas a entrar').waitFor();
  assert.equal(await popup.locator('li').count(), 4);
  assert.ok((await notices()).includes('login'));
  await worker.evaluate(() => chrome.notifications.clear('login'));
  await refresh();
  assert.ok(!(await notices()).includes('login'));
  await shot(popup, 'clave-caducada');
  // El navegador olvida el foquito al cerrarse. Al abrirlo vuelve lo último que se supo, sin esperar a que Moodle conteste.
  await worker.evaluate(() => {
    const [real, gate] = [globalThis.fetch, new Promise((done) => { globalThis.answer = done; })];
    // El navegador también carga el dibujo del ícono con fetch: ese no espera.
    globalThis.fetch = (url, init) => (/^http/.test(url) ? gate.then(() => real(url, init)) : real(url, init));
    globalThis.bulb = undefined;
    chrome.runtime.onStartup.dispatch();
  });
  await until('el foquito al abrir el navegador', async () => (await bulb())[0]);
  assert.deepEqual(await bulb(), ['/icon/16.png', 'Foquito: 4 pendientes, sin actualizar']);
  await worker.evaluate(() => globalThis.answer());
  await until('el aviso al abrir el navegador', async () => (await notices()).includes('login'));
  step('si la clave caduca conserva los datos y lo avisa una vez, y otra al abrir el navegador');

  const [login] = await Promise.all([context.waitForEvent('page'), popup.getByRole('button', { name: 'Entrar a Moodle' }).click()]);
  await login.waitForURL(`${moodle.base}/login/index.php`);
  await login.close();
  // Lo consulta enseguida, sin esperar a la próxima lectura.
  assert.ok((await worker.evaluate(() => chrome.alarms.getAll())).some((alarm) => alarm.name === 'login-1'));
  await site.goto(`${moodle.base}/entrar`);
  await comeBack(popup);
  await popup.getByText('Moodle pide que vuelvas a entrar').waitFor({ state: 'detached' });
  assert.equal((await stored()).access.token, moodle.state.key);
  // El navegador permite quitarle a una extensión el acceso a un sitio.
  const manager = await context.newPage();
  await manager.goto('chrome://extensions');
  const siteAccess = (hostAccess) => manager.evaluate((change) => chrome.developerPrivate.updateExtensionConfiguration(change), { extensionId: new URL(origin).host, hostAccess });
  await siteAccess('ON_CLICK');
  moodle.state.key = 'e'.repeat(32); // caduca con la sesión abierta
  await refresh();
  await popup.getByText('El navegador no deja que Foquito lea tu Moodle').waitFor();
  await siteAccess('ON_ALL_SITES');
  await manager.close();
  await refresh();
  assert.equal((await stored()).snapshot.status, 'ok');
  assert.equal((await stored()).access.token, moodle.state.key);
  step('al volver de iniciar sesión se renueva, y con la sesión abierta lo hace sin preguntar, salvo que el navegador no lo deje');

  other = await startFakeMoodle();
  const change = options.getByRole('button', { name: 'Usar otro Moodle' });
  await change.click();
  await options.getByRole('button', { name: 'Cancelar' }).click();
  await change.click();
  assert.equal(await address.inputValue(), moodle.base);
  await shot(options, 'otro-moodle');
  await address.fill(`http://127.0.0.1:${stranger.address().port}`);
  await accept.click();
  await options.getByText('No se encontró un Moodle en esa dirección').waitFor();
  await shot(options, 'no-es-moodle');
  await options.getByRole('button', { name: 'Cancelar' }).click();
  await options.getByText('Conectado.').waitFor();
  assert.equal((await stored()).access.token, moodle.state.key);
  step('si en la dirección no hay un Moodle lo dice y conserva la conexión que había');

  await change.click();
  await address.fill(`${other.base}/my/`);
  await accept.click();
  await options.getByText('No hay una sesión de Moodle abierta').waitFor();
  const { settings: moved, access: none, snapshot: empty } = await stored();
  assert.deepEqual([moved.baseUrl, none, empty.tasks], [other.base, undefined, []]);
  assert.deepEqual([...other.state.received], []);
  await change.click();
  await address.fill(moodle.base);
  await accept.click();
  await options.getByText('Conectado.').waitFor();
  step('al cambiar de Moodle no se lleva la clave ni los datos del anterior');

  moodle.state.key = null; // un Moodle que no da claves
  await refresh();
  assert.equal((await stored()).snapshot.status, 'ok');
  // Sin la clave no se puede saber qué se calificó en clase.
  assert.deepEqual(await popup.locator('li a').allTextContents(), [...titles, 'Taller en clase']);
  assert.equal(await popup.getByRole('link', { name: 'Materias' }).count(), 0);
  const [tab] = await Promise.all([context.waitForEvent('page'), popup.locator('li').first().click({ position: { x: 200, y: 50 } })]);
  await tab.waitForURL(`${moodle.base}/mod/quiz/view.php?id=41`);
  await tab.close();
  await options.getByText('Este Moodle no permite que las aplicaciones sigan conectadas').waitFor();
  moodle.state.loggedIn = false;
  await refresh();
  await popup.getByText('Tu sesión de Moodle está cerrada').waitFor();
  assert.equal(await popup.locator('li').count(), 5);
  await shot(popup, 'sesion-cerrada');
  step('en un Moodle sin claves sigue leyendo los pendientes con la sesión');

  moodle.state.stuck = true;
  const asked = moodle.state.requests;
  await options.evaluate(() => void chrome.runtime.sendMessage({ type: 'sync' }));
  await until('una lectura que no termina', () => moodle.state.requests > asked);
  options.once('dialog', (dialog) => dialog.accept());
  await options.getByRole('button', { name: 'Borrar todos los datos' }).click();
  await accept.waitFor();
  assert.equal(await address.inputValue(), 'https://aulavirtualmoodle.uleam.edu.ec');
  assert.deepEqual(await stored(), { hasKey: false });
  assert.deepEqual(await worker.evaluate(() => chrome.storage.session.get()), {});
  assert.deepEqual(await worker.evaluate(() => chrome.alarms.getAll()), []);
  assert.deepEqual(await notices(), []);
  assert.equal(await badge(), '');
  assert.deepEqual(await bulb(), ['/icon/off-16.png', 'Foquito']);
  step('borra todos los datos sin esperar a que Moodle conteste');

  assert.deepEqual(errors, []);
  assert.deepEqual(moodle.state.mistakes, []);
  assert.deepEqual(Object.keys(moodle.state.calls).filter((name) => !/_get_/.test(name)), []);
  step('solo usó servicios de lectura y la clave no salió en ninguna dirección');
} finally {
  await context.close();
  moodle.close();
  other?.close();
  stranger.close();
  await rm(profile, { recursive: true, force: true });
}
