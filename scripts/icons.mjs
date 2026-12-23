// Genera public/icon/*.png: el foquito prendido, que es también el ícono de la extensión, apagado y en rojo.
// En la barra se ve a 16 px, así que los tamaños pequeños usan un dibujo más simple y de trazo grueso.
// El de 128 es para la tienda, que pide un dibujo de 96 con 16 px transparentes a cada lado. En las pantallas va el de 96.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const large = read('icon.svg');
const small = read('icon-small.svg');
const store = large.replace('0 0 128 128', '-16 -16 160 160');
const STATES = { '': '', 'off-': '--glass:none;--edge:#9fb2c0;--wire:#9fb2c0', 'urgent-': '--glass:#ff7566' };
const browser = await chromium.launch();
for (const [state, colors] of Object.entries(STATES)) {
  for (const size of state ? [16, 32, 48, 96] : [16, 32, 48, 96, 128]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>body{margin:0;${colors}}svg{display:block;width:${size}px}</style>${size < 48 ? small : size < 128 ? large : store}`);
    await page.screenshot({ path: fileURLToPath(new URL(`../public/icon/${state}${size}.png`, import.meta.url)), omitBackground: true });
    await page.close();
  }
}
await browser.close();
