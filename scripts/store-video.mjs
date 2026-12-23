// Genera docs/tienda/recorrido.mp4, el recorrido para quien revisa la extensión: la extensión real, sin retoques, con un
// Moodle simulado. Necesita ffmpeg y la compilación de las pruebas: npx wxt build --mode e2e && node scripts/store-video.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright';
import { extension, icon, moodle, out, TITLE } from './sample.mjs';

const BULB = { off: '--glass:none;--edge:#9fb2c0;--wire:#9fb2c0', on: '', urgent: '--glass:#ff7566' };
const stage = `<!doctype html><style>
  body { margin: 0; height: 100vh; overflow: hidden; background: #17354d; color: #fff; font: 26px/36px system-ui, sans-serif; }
  .copy { position: absolute; left: 72px; top: 88px; width: 560px; }
  h1 { margin: 0 0 20px; font-size: 40px; line-height: 50px; letter-spacing: -.02em; text-wrap: balance; }
  p { margin: 0; color: #b9c8d3; text-wrap: balance; }
  .brand { position: absolute; left: 72px; bottom: 64px; display: flex; align-items: center; gap: 16px; font-size: 30px; font-weight: 700; }
  .brand svg { width: 84px; margin-left: -8px; }
  iframe { position: absolute; left: 716px; top: 25px; width: 400px; height: 600px; border: 0; border-radius: 14px; background: #fff; transform: scale(1.25); transform-origin: 0 0; }
  #hand { position: absolute; left: 0; top: 0; width: 28px; translate: 1000px 620px; pointer-events: none; transition: translate .5s ease-in-out, scale .1s; }
</style><div class="copy"><h1></h1><p lang="en"></p></div><div class="brand">${icon.replace(/<rect[^>]*>/, '')}Foquito</div><iframe></iframe>
<svg id="hand" viewBox="0 0 24 24" fill="#111" stroke="#fff" stroke-width="1.6"><path d="M4 2l15 12-6.6.9L8.6 21z"/></svg>`;

const context = await chromium.launchPersistentContext('', {
  // Las páginas de la extensión no dejan que nadie las enmarque; aquí hace falta para grabarlas junto a los textos.
  channel: 'chromium', headless: true, locale: 'es-EC', bypassCSP: true, viewport: { width: 1280, height: 800 },
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
context.setDefaultTimeout(8000);
const folder = mkdtempSync(join(tmpdir(), 'foquito-'));
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const origin = `chrome-extension://${new URL(worker.url()).host}`;
  const page = await context.newPage();
  await page.goto(`${origin}/manifest.json`);
  await page.setContent(stage);
  const view = page.frameLocator('iframe');
  const open = async (file, text) => {
    await page.locator('iframe').evaluate((frame, url) => { frame.src = url; }, `${origin}/${file}`);
    await view.getByText(text).first().waitFor();
  };
  const say = (spanish, english) => page.evaluate(([title, text]) => {
    document.querySelector('h1').textContent = title;
    document.querySelector('p').textContent = text;
  }, [spanish, english]);
  /** El foco del rótulo va como el de la barra, que no sale en la grabación. */
  const light = (bulb) => page.locator('.brand').evaluate((brand, colors) => { brand.style = colors; }, BULB[bulb]);
  const press = async (target) => {
    await target.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await target.boundingBox();
    const hand = page.locator('#hand');
    await hand.evaluate((node, [left, top]) => { node.style.translate = `${left}px ${top}px`; }, [x + Math.min(width / 2, 90), y + height / 2]);
    await wait(700);
    await hand.evaluate((node) => { node.style.scale = '.8'; });
    await wait(130);
    await hand.evaluate((node) => { node.style.scale = '1'; });
    await target.click();
  };
  const scroll = (target, offset = 0) => target.evaluate((node, top) => scrollBy({ top: node.getBoundingClientRect().top - top, behavior: 'smooth' }), offset);
  const button = (name) => view.getByRole('button', { name, exact: true });
  const link = (name) => view.getByRole('link', { name, exact: true });
  const title = view.getByRole('heading', { name: 'Foquito' });

  await say('Al instalarla se abren los ajustes: explican qué datos usa. Todavía no lee nada.', 'On install, the settings open and explain which data is used. Nothing is read yet.');
  await light('off');
  await open('options.html', 'Dirección de tu Moodle');

  const frames = [];
  const session = await context.newCDPSession(page);
  session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push([metadata.timestamp, data]);
    session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 95 });

  await wait(3500);
  await scroll(button('Aceptar y conectar'), 440);
  await wait(3500);
  await say('Viene puesta la dirección de la ULEAM. Con otra, el navegador pide permiso solo para ese sitio. Este Moodle es simulado.', 'ULEAM’s address is preset. For any other, the browser asks for that single site. This Moodle is simulated.');
  const address = view.getByLabel('Dirección de tu Moodle');
  await scroll(title, 40);
  await wait(1500);
  await press(address);
  await address.fill('');
  await address.pressSequentially(moodle.base, { delay: 45 });
  await wait(2500);
  await say('El estudiante acepta. Si no tiene la sesión abierta, entra en la página de Moodle: la extensión no ve su contraseña.', 'The student accepts. If not signed in, they do so on Moodle itself: the extension never sees the password.');
  await press(button('Aceptar y conectar'));
  await button('Entra a Moodle').waitFor();
  await scroll(title, 40);
  await wait(4500);
  const login = await context.newPage();
  await login.goto(`${moodle.base}/entrar`);
  await login.close();
  await say('Al volver se conecta, y ya no hay que iniciar sesión a cada rato.', 'Once back, it connects. No more signing in every time.');
  await press(button('Volver a intentar'));
  await view.getByText('Conectado.').waitFor();
  await light('urgent');
  await wait(3000);

  await say('La lista, con lo primero que vence arriba. En la barra, el foco se pone en rojo.', 'The list, soonest first. In the toolbar, the bulb turns red.');
  await open('popup.html', TITLE);
  await wait(3500);
  await press(link(TITLE));
  await view.getByText('Formulario para crear y editar.').waitFor();
  await say('Cada tarea por dentro: fechas, instrucciones y qué hay que entregar.', 'Inside each assignment: dates, instructions and what to submit.');
  await wait(3500);
  await press(button('Volver'));
  await say('Las materias, con sus calificaciones y los comentarios del docente.', 'Courses, with their grades and the teacher’s feedback.');
  await press(link('Materias'));
  await wait(700);
  await press(link('Desarrollo Móvil'));
  await wait(700);
  await press(link('Calificaciones'));
  await view.getByText('Evaluación del primer parcial').waitFor();
  await wait(3000);

  await say('Recordatorios con la antelación que elijas, y las fechas en Google Calendar si quieres.', 'Reminders as early as you choose, and the dates in Google Calendar if you want.');
  await open('options.html', 'Conectado.');
  await scroll(view.getByRole('heading', { name: 'Recordatorios' }), 20);
  await wait(1500);
  await press(view.getByRole('switch', { name: 'Personalizado' }));
  await wait(3000);
  await say('Un botón borra todo, y para volver a leer hay que aceptar otra vez.', 'One button erases everything. Reading again requires accepting again.');
  page.once('dialog', (dialog) => dialog.accept());
  await scroll(button('Borrar todos los datos'), 420);
  await wait(1200);
  await press(button('Borrar todos los datos'));
  await button('Aceptar y conectar').waitFor();
  await light('off');
  await scroll(title, 40);
  await wait(3500);
  await session.send('Page.stopScreencast');

  // Cada cuadro dura hasta el siguiente.
  const list = frames.map(([time, data], index) => {
    writeFileSync(join(folder, `${index}.jpg`), data, 'base64');
    return `file ${index}.jpg\nduration ${((frames[index + 1]?.[0] ?? time + 2) - time).toFixed(4)}`;
  });
  writeFileSync(join(folder, 'list.txt'), list.join('\n'));
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-f', 'concat', '-i', join(folder, 'list.txt'), '-r', '30',
    '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-movflags', '+faststart', join(out, 'recorrido.mp4'),
  ], { stdio: 'inherit' });
} finally {
  await context.close();
  moodle.close();
  rmSync(folder, { recursive: true, force: true });
}
