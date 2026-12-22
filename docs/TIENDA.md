# Ficha de Foquito en Chrome Web Store

Textos para copiar en cada pestaña del panel de desarrollador. Si cambia lo que hace la extensión, se cambian también aquí y en la [política de privacidad](../PRIVACIDAD.md): la tienda exige que coincidan.

**Paquete:** `npm run zip` crea `.output/foquito-0.1.0-chrome.zip`. Cada envío necesita una versión mayor que la anterior en `package.json`.

## Ficha (Store listing)

El nombre y el resumen salen del paquete. El nombre no lleva «Moodle» porque sus [normas de marca](https://github.com/moodle/moodle/blob/main/TRADEMARK.txt) no lo permiten en el nombre de un programa; en la descripción sí.

**Descripción**

```text
Foquito te muestra lo que tienes por entregar en el Moodle de la ULEAM y te avisa antes de que venza, sin que entres a la página a cada rato.

UN FOCO EN LA BARRA
• Apagado: no tienes nada por entregar.
• Prendido: tienes algo por entregar.
• En rojo: algo vence en menos de 24 horas.

QUÉ PUEDES HACER
• Ver las tareas y los cuestionarios de todas tus materias. Arriba, lo primero que vence.
• Abrir una tarea y leer sus instrucciones, archivos, fechas, lo que entregaste, la nota y los comentarios.
• Recorrer tus materias: contenido, avisos, foros y calificaciones.
• Recibir recordatorios 24, 6 y 1 hora antes, y otro con la antelación que elijas. Llegan mientras el navegador está abierto.
• Llevar una actividad a Google Calendar ya escrita, o añadir todas las fechas de una vez.

QUÉ NECESITAS
Una cuenta de estudiante en aulavirtualmoodle.uleam.edu.ec. Inicias sesión en esa página, como siempre, y Foquito sigue conectado aunque la cierres. Para entregar una tarea o resolver un cuestionario te lleva a su página.

TU PRIVACIDAD
• Antes de leer nada te explica qué datos usa y espera a que aceptes.
• Nunca pide ni guarda tu contraseña.
• Lo que lee se guarda cifrado en tu navegador. El autor no lo recibe.
• Solo tiene acceso al sitio de arriba, y solo para leer: no entrega ni cambia nada.
• Puedes borrar todo con un botón.
Política de privacidad: https://github.com/JohandryViles/foquito/blob/main/PRIVACIDAD.md

Es gratis y nada se bloquea por no pagar. «Invítame un café» e «Invítame un pan» abren el PayPal del autor: son voluntarios.

Elaborado por Johandry Viles. Extensión no oficial: no la hacen ni la respaldan la ULEAM ni Moodle. Moodle es una marca registrada de Moodle Pty Ltd.
```

| Campo | Valor |
|---|---|
| Categoría | Educación |
| Idioma | Español (Latinoamérica) |
| Ícono de la tienda | `public/icon/128.png` |
| Capturas, en este orden | `docs/tienda/1-pendientes.png` a `5-recordatorios.png` |
| Imagen promocional pequeña | `docs/tienda/promo.png` |
| Página principal | https://github.com/JohandryViles/foquito |
| Asistencia | https://github.com/JohandryViles/foquito/issues |
| Contenido para adultos | No |

Las imágenes se rehacen con `npx wxt build --mode e2e && node scripts/store-images.mjs`. Usan datos inventados.

## Privacidad (Privacy)

**Finalidad única**

```text
Mostrar al estudiante sus actividades, materias y calificaciones del Moodle de la ULEAM, y recordarle lo que está por vencer, sin entrar a la página.
```

**storage**

```text
Guarda en el navegador, cifrados, los pendientes, la clave de acceso que Moodle da al estudiante y sus ajustes. Así la lista se ve al instante y los recordatorios funcionan sin iniciar sesión cada vez.
```

**alarms**

```text
Actualiza la lista cada 30 minutos y programa los recordatorios a la hora que eligió el estudiante.
```

**notifications**

```text
Muestra los recordatorios de lo que está por vencer y avisa cuando hay que volver a entrar a Moodle.
```

**Acceso a `https://aulavirtualmoodle.uleam.edu.ec/*`**

```text
Es el Moodle de la universidad y el único sitio al que accede. De ahí lee las actividades, materias, entregas y calificaciones del estudiante. No basta con activeTab: la lista y los recordatorios se actualizan aunque no haya una pestaña de Moodle abierta. No inserta código en la página ni modifica nada.
```

**Código remoto:** no lo usa. Todo el código va en el paquete, sin reducir ni ofuscar.

**Datos que se declaran**

- Información de identificación personal: el número de usuario en Moodle y los nombres de quienes escriben en los foros.
- Información de autenticación: la clave de acceso que da Moodle. Nunca la contraseña.
- Comunicaciones personales: los mensajes de los foros y los comentarios de los docentes.
- Contenido de sitios web: actividades, materias, entregas y calificaciones.

Las tres certificaciones se marcan: los datos no se venden ni se ceden, no se usan para otra cosa y no se usan para evaluar créditos.

**Política de privacidad:** https://github.com/JohandryViles/foquito/blob/main/PRIVACIDAD.md

## Distribución (Distribution)

Gratis, sin compras dentro de la extensión. Visibilidad pública, en todas las regiones.

## Instrucciones de prueba (Test instructions)

```text
Requiere una cuenta de estudiante de la ULEAM, personal, que no puedo compartir.
Sin cuenta: al instalar se abren los ajustes con los datos que usa; no lee nada hasta pulsar «Aceptar y conectar». Sin sesión iniciada pide entrar a aulavirtualmoodle.uleam.edu.ec, el único sitio al que accede.
Todo lo demás se ve con un Moodle simulado:
git clone https://github.com/JohandryViles/foquito && cd foquito && npm i && npx playwright install chromium && npm run test:e2e
```
