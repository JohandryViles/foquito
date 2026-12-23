# Política de privacidad de Foquito

Última actualización: 22 de diciembre de 2026. Versión 0.1.0.

Foquito es una extensión de navegador hecha por Johandry Viles para estudiantes de la ULEAM. No la hace ni la respalda la universidad.

**En pocas palabras:** Foquito lee tu Moodle para mostrarte tus tareas y avisarte a tiempo. Lo que guarda queda cifrado en tu navegador. El autor no recibe ni puede ver tus datos: no hay servidor propio, analítica ni publicidad.

## Qué datos usa y para qué

| Dato | Para qué | Dónde queda |
|---|---|---|
| Actividades con fecha: título, materia, tipo, enlace, cuándo vencen y si ya las entregaste | Mostrarte la lista y avisarte | En tu navegador, cifrado |
| Lo que abres: materias y su contenido, instrucciones, tus entregas, comentarios, foros (con el nombre de quien escribe) y calificaciones | Mostrártelo sin entrar a la página de Moodle | En la memoria del navegador; desaparece al cerrarlo |
| Tu número de usuario en Moodle y la clave de acceso que Moodle da a su app | Leer lo anterior sin pedirte que entres a cada rato | En tu navegador, cifrado |
| Tus ajustes: la dirección de tu Moodle, qué recordatorios quieres y cuáles ya se mostraron | Leer el sitio correcto y avisarte una sola vez | En tu navegador, cifrado |

En cada lectura revisa también, aunque no las abras, las entregas y notas de las tareas empezadas o vencidas y si participaste en los foros vencidos. Es para saber qué sigue pendiente, y no lo guarda.

No usa los datos para nada más.

## Tu consentimiento

La extensión no lee nada hasta que pulsas «Aceptar y conectar» en sus ajustes, donde se explica qué datos usa. Puedes retirarlo en cualquier momento con «Borrar todos los datos» o desinstalándola.

## Cómo accede a Moodle

Solo se conecta al Moodle que eliges. Viene puesto el de la ULEAM, `aulavirtualmoodle.uleam.edu.ec`; si escribes otra dirección, el navegador te pide permiso para ese único sitio, y la extensión renuncia a él cuando cambias de Moodle o borras los datos. El permiso para el de la ULEAM es fijo: se quita al desinstalarla.

Inicias sesión en la página de tu Moodle, como siempre: la extensión nunca pide, lee ni guarda tu contraseña. Tampoco lee ni guarda cookies: es el navegador quien muestra a Moodle que tu sesión está abierta. Con ella abierta pide a Moodle la misma clave que Moodle da a su app oficial, y con ella lee tu información. Moodle decide cuánto dura; lo habitual son 12 semanas. Cuando caduca, pide otra si tienes la sesión abierta o te avisa para que entres.

La extensión solo lee: no entrega tareas, no publica y no cambia nada en Moodle. Lo consulta cada 30 minutos mientras el navegador está abierto, antes de cada recordatorio y cuando la usas.

Si Moodle dejara de dar claves a las aplicaciones, la extensión usaría la sesión abierta en el navegador y solo mostraría los pendientes. En ese caso podría mantener tu sesión activa por más tiempo.

## Con quién se comparten

- **El Moodle que elegiste:** de ahí salen los datos y con él se comunica la extensión. Si cambias a otro, antes se borran la clave y los datos del anterior.
- **Google Calendar, solo si pulsas sus botones.** Con una actividad, se abre Google Calendar con su título, materia, fechas, instrucciones, nombres de archivos y enlace ya escritos: Google los recibe al abrirse la página, y tú decides si guardarla. Con «Añadir todo a Google Calendar», Google recibe la dirección privada de tu calendario de Moodle y lo consulta cada cierto tiempo hasta que lo quites. Ahí están los títulos, descripciones y fechas de tus materias y los eventos personales que hayas creado en Moodle. Quien tenga esa dirección puede leerlos, así que no la compartas. A lo que guardes allí se le aplica la política de Google.
- **Nadie más.** Los datos no se venden ni se ceden. Los enlaces a otros sitios, como los que ponen los docentes o los de PayPal, se abren solo si los pulsas, y la extensión no les añade ningún dato tuyo.

## Cómo se protegen

- Viajan siempre por HTTPS.
- Se guardan cifrados con AES-256. La clave de cifrado se crea en tu navegador, ni la propia extensión puede leerla y se elimina al borrar los datos.
- Esa protección no sirve frente a quien use tu misma cuenta del computador o copie de ahí los archivos del navegador. La clave de Moodle funciona aunque cierres la sesión en su página: en un equipo compartido, pulsa «Borrar todos los datos» al terminar.

## Cuánto tiempo se guardan y cómo borrarlos

Los pendientes se reemplazan en cada lectura. Todo se borra al pulsar «Borrar todos los datos» en los ajustes o al desinstalar la extensión. No se borran los archivos que hayas descargado, lo que hayas añadido a Google Calendar ni el historial del navegador, donde pueden quedar los nombres de las materias y los archivos que abriste en pestañas y lo que mandaste a Google Calendar.

Si además quieres anular la clave en Moodle, pídelo a quien administra el aula virtual o hazlo en tus preferencias, si te muestran «Claves de seguridad». Como es la misma que usa la app de Moodle, tendrás que volver a entrar también en el teléfono.

## Permisos

- **Acceso a `aulavirtualmoodle.uleam.edu.ec`:** leer tus tareas, materias y calificaciones.
- **Acceso opcional a otro sitio:** no se concede al instalar. Se pide solo para la dirección que escribes, si usas otro Moodle.
- **Almacenamiento:** guardar los pendientes, la clave de acceso y los ajustes.
- **Alarmas:** actualizar la lista y programar los recordatorios.
- **Notificaciones:** mostrar los recordatorios y avisarte cuando hay que volver a entrar a Moodle.

## Uso limitado

El uso que Foquito hace de los datos cumple la Política de Datos del Usuario de Chrome Web Store, incluidos los requisitos de Uso Limitado: se usan solo para mostrarte tus actividades y avisarte, no se transfieren salvo lo descrito arriba, no se usan para publicidad y ninguna persona los lee.

*The use of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.*

## Cambios y contacto

Los cambios se publican en esta página con su fecha. Si algún día la extensión usara los datos de otra forma, lo diría y volvería a pedir tu consentimiento.

Para dudas o problemas, abre un aviso en [github.com/JohandryViles/foquito/issues](https://github.com/JohandryViles/foquito/issues). Es público: no escribas ahí datos personales. Si no tienes cuenta de GitHub o prefieres escribir en privado, usa el correo de contacto que aparece en la [ficha de Chrome Web Store](https://chromewebstore.google.com/detail/foquito/jdclknoeogfmioilkgjojaapjafkmfci).
