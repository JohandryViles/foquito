// Genera docs/tienda/*.png, las imágenes de la ficha: pantallas reales de la extensión con un semestre inventado.
// Usa la compilación de las pruebas: npx wxt build --mode e2e && node scripts/store-images.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { extension, icon, moodle, out, TITLE } from './sample.mjs';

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
  await page.goto(`${origin}/options.html`);
  await page.getByLabel('Dirección de tu Moodle').fill(moodle.base);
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
const OFF = '--glass:none;--edge:#9fb2c0;--wire:#9fb2c0';
/** Los rayos de un foco prendido, alrededor del vidrio: centro en (64, 52) y radio 36. */
const rays = [-210, -170, -130, -90, -50, -10, 30].map((angle) => `<path d="M112 52h12" transform="rotate(${angle} 64 52)"/>`).join('');
/** El foco sin el cuadro que lo rodea en el ícono. */
const bare = icon.replace(/<rect[^>]*>/, '');
const bulb = (colors, light) => `<div class="bulb" style="${colors}">${bare.replace('</g>', `<g stroke="${light}" stroke-width="7">${rays}</g></g>`)}</div>`;
const screen = (background, title, text, picture) => `<body style="background:${background};color:${background === NAVY ? '#fff' : NAVY}">
  <div class="copy"><h1>${title}</h1><p>${text}</p></div><div class="brand">${background === NAVY ? bare : icon}Foquito</div><img src="data:image/png;base64,${picture.toString('base64')}">`;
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
    .bulb svg { display: block; width: 340px; margin: 0 auto; overflow: visible; }
    .promo { display: grid; place-items: center; }
    /* La rosca es más corta que los rayos: así queda centrado a la vista. */
    .promo svg { width: 256px; padding-top: 18px; }
  </style>${body}`);
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} se sale`);
  await page.screenshot({ path: `${out}/${name}.png` });
}
await browser.close();
