# Foquito

Tus tareas de Moodle, a tiempo. Extensión para Chrome, Edge y Brave que muestra lo que tienes por entregar en el Moodle de la ULEAM y te avisa antes de que venza, sin entrar a su página.

![Lista de pendientes de Foquito, con lo primero que vence arriba](docs/tienda/1-pendientes.png)

No es oficial: no la hacen ni la respaldan la ULEAM ni Moodle.

## Qué hace

- **Un foco en la barra:** apagado si no tienes nada por entregar, prendido si tienes algo y en rojo cuando algo vence en menos de 24 horas.
- **Pendientes** de todas las materias, por día: arriba lo primero que vence y al final lo vencido que todavía se puede entregar.
- **Cada tarea por dentro:** instrucciones, archivos, fechas, lo que entregaste, la nota y los comentarios.
- **Materias:** contenido por secciones, avisos, foros y calificaciones.
- **Recordatorios** 24, 6 y 1 hora antes, y otro con la antelación que elijas.
- **Google Calendar:** cada actividad se abre allí ya escrita, solo para guardarla. En los ajustes se añaden todas las fechas de una vez.

La extensión solo lee: para entregar una tarea o resolver un cuestionario te lleva a su página en Moodle. Los recordatorios llegan mientras el navegador está abierto; si estaba cerrado, al abrirlo. Las fórmulas LaTeX se ven como texto.

## Instalarla

Pronto en Chrome Web Store. Mientras tanto se instala desde el código, con [Node.js](https://nodejs.org) 22 o posterior:

```bash
git clone https://github.com/JohandryViles/foquito.git
cd foquito
npm install
npm run build
```

1. Abre `chrome://extensions` (`edge://extensions` o `brave://extensions`) y activa el modo de desarrollador.
2. Pulsa «Cargar descomprimida» y elige la carpeta `.output/chrome-mv3`.
3. Se abren los ajustes: lee qué datos usa y pulsa «Aceptar y conectar». Si no tienes la sesión abierta, te pedirá entrar a Moodle.
4. Para ver el foco, fija Foquito en la barra desde el menú de extensiones.

## Privacidad

- No lee nada hasta que aceptas, y solo tiene acceso a `aulavirtualmoodle.uleam.edu.ec`.
- Nunca pide ni guarda tu contraseña. Inicias sesión en la página de Moodle, como siempre, y la extensión recibe la clave de acceso que Moodle da a su app oficial. Con ella sigue conectada aunque cierres la sesión, hasta que la clave caduque.
- Lo que guarda queda cifrado en tu navegador. No hay servidor propio, analítica ni publicidad.

Los permisos que pide, para qué sirve cada uno y cómo borrar los datos están en la [política de privacidad](PRIVACIDAD.md).

## Desarrollo

Está hecha con [WXT](https://wxt.dev), React y TypeScript.

| Carpeta | Contenido |
|---|---|
| `entrypoints/` | La ventana, los ajustes y lo que corre en segundo plano |
| `lib/` | Lectura de Moodle, recordatorios, cifrado y formato |
| `tests/` | Pruebas, con un Moodle simulado |
| `scripts/` | Generan los íconos y las imágenes de la tienda |
| `docs/` | [Textos](docs/TIENDA.md) e imágenes para la tienda |

| Comando | Qué hace |
|---|---|
| `npm run check` | Revisa los tipos |
| `npm test` | Pruebas unitarias |
| `npm run test:e2e` | Prueba la extensión en un navegador contra el Moodle simulado (la primera vez, `npx playwright install chromium`) |
| `npm run zip` / `npm run zip:edge` | Crean el paquete para cada tienda |

`BROWSER_PATH=/usr/bin/brave npm run test:e2e` usa otro navegador. La compilación `chrome-mv3-e2e` es solo para pruebas: no la publiques. Para ver respuestas reales de Moodle sirve su [sitio de demostración](https://school.moodledemo.net), que publica una cuenta de estudiante en la página de acceso.

## Créditos

Elaborado por Johandry Viles. Si te sirve, [invítame un café](https://paypal.me/Johandry1601).

La lectura de Moodle está basada en [Moodle_Homework_assignment](https://github.com/ElkinDelgado25/Moodle_Homework_assignment). Moodle es una marca registrada de Moodle Pty Ltd.
