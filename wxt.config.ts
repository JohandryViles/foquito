import { defineConfig } from 'wxt';
import { MOODLE_URL } from './lib/types';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // El modo e2e va a otra carpeta para que nunca se empaquete por error.
  outDirTemplate: '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}',
  vite: () => ({
    // Chrome recomienda enviar el código tal como se escribió, sin reducirlo: así se revisa más rápido.
    build: { minify: false },
    // El empaquetador anota de qué archivo sale cada parte, y en una pone la ruta completa de este equipo.
    plugins: [{ name: 'relative-paths', renderChunk: (code: string) => code.replaceAll(process.cwd(), '.') }],
  }),
  manifest: ({ mode }) => ({
    name: 'Foquito',
    description:
      'Tareas, materias y notas del Moodle de la ULEAM, con recordatorios y sin iniciar sesión a cada rato. Extensión no oficial.',
    minimum_chrome_version: '120',
    permissions: ['storage', 'alarms', 'notifications'],
    // Lo que escriben los docentes no puede cargar nada de otros sitios dentro de la extensión.
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'self'; img-src 'self' blob: data:; media-src 'none'; frame-src blob:",
    },
    // El permiso más estrecho posible: un solo sitio. En las pruebas, también el Moodle falso.
    host_permissions: [`${MOODLE_URL}/*`, ...(mode === 'e2e' ? ['http://127.0.0.1/*'] : [])],
  }),
});
