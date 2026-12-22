# Política de privacidad de Foquito

Última actualización: 22 de diciembre de 2026. Versión 0.1.0.

Foquito es una extensión de navegador hecha por Johandry Viles para estudiantes de la ULEAM. No la hace ni la respalda la universidad.

**En pocas palabras:** Foquito lee tu Moodle para mostrarte tus tareas y avisarte a tiempo. Lo que lee se queda cifrado en tu navegador. El autor no recibe ni puede ver tus datos: no hay servidor propio, analítica ni publicidad.

## Qué datos usa y para qué

| Dato | Para qué | Dónde queda |
|---|---|---|
| Actividades con fecha: título, materia, tipo, enlace, cuándo vencen y si ya las entregaste | Mostrarte la lista y avisarte | En tu navegador, cifrado |
| Lo que abres: materias y su contenido, instrucciones, tus entregas, comentarios, foros (con el nombre de quien escribe) y calificaciones | Mostrártelo sin entrar a la página de Moodle | En la memoria del navegador; desaparece al cerrarlo |
| Tu número de usuario en Moodle y la clave de acceso que Moodle da a su app | Leer lo anterior sin pedirte que entres a cada rato | En tu navegador, cifrado |
| Tus ajustes: qué recordatorios quieres y cuáles ya se mostraron | Avisarte una sola vez | En tu navegador, cifrado |

No usa los datos para nada más.

## Tu consentimiento

La extensión no lee nada hasta que pulsas «Aceptar y conectar» en sus ajustes, donde se explica qué datos usa. Puedes retirarlo en cualquier momento con «Borrar todos los datos» o desinstalándola.

## Cómo accede a Moodle

Solo se conecta a `aulavirtualmoodle.uleam.edu.ec`. Inicias sesión en esa página, como siempre: la extensión nunca pide, lee ni guarda tu contraseña. Con la sesión abierta pide a Moodle la misma clave que Moodle da a su app oficial, y con ella lee tu información. Moodle decide cuánto dura; lo habitual son 12 semanas. Cuando caduca, pide otra si tienes la sesión abierta o te avisa para que entres.

La extensión solo lee: no entrega tareas, no publica y no cambia nada en Moodle. Lo consulta cada 30 minutos mientras el navegador está abierto, antes de cada recordatorio y cuando la usas.

Si Moodle dejara de dar claves a las aplicaciones, la extensión usaría la sesión abierta en el navegador y solo mostraría los pendientes. En ese caso podría mantener tu sesión activa por más tiempo.

## Con quién se comparten

- **Moodle de la ULEAM:** de ahí salen los datos y con él se comunica la extensión.
- **Google Calendar, solo si pulsas sus botones.** Con una actividad, se abre Google Calendar con su título, materia, fechas, instrucciones, nombres de archivos y enlace ya escritos, y tú decides si guardarla. Con «Añadir todo», Google recibe la dirección privada de tu calendario de Moodle y la consulta cada cierto tiempo hasta que quites ese calendario; quien tenga esa dirección puede leer las fechas de tus materias, así que no la compartas. A lo que guardes allí se le aplica la política de Google.
- **Nadie más.** Los datos no se venden ni se ceden. Los enlaces a otros sitios, como los que ponen los docentes o los de PayPal, se abren solo si los pulsas y no llevan tus datos.

## Cómo se protegen

- Viajan siempre por HTTPS.
- Se guardan cifrados con AES-256. La clave de cifrado se crea en tu navegador, no se puede extraer y se destruye al borrar los datos.
- Esa protección no sirve frente a quien use tu misma cuenta del computador. La clave de Moodle funciona aunque cierres la sesión en su página: en un equipo compartido, pulsa «Borrar todos los datos» al terminar.

## Cuánto tiempo se guardan y cómo borrarlos

Los pendientes se reemplazan en cada lectura. Todo se borra al pulsar «Borrar todos los datos» en los ajustes o al desinstalar la extensión. No se borran los archivos que hayas descargado ni lo que hayas añadido a Google Calendar.

Si además quieres anular la clave en Moodle, pídelo a quien administra el aula virtual o hazlo en tus preferencias, si te muestran «Claves de seguridad». Como es la misma que usa la app de Moodle, tendrás que volver a entrar también en el teléfono.

## Permisos

- **Acceso a `aulavirtualmoodle.uleam.edu.ec`:** leer tus tareas, materias y calificaciones. No tiene acceso a ningún otro sitio.
- **Almacenamiento:** guardar los pendientes, la clave de acceso y los ajustes.
- **Alarmas:** actualizar la lista y programar los recordatorios.
- **Notificaciones:** mostrar los recordatorios y avisarte cuando hay que volver a entrar a Moodle.

## Uso limitado

El uso que Foquito hace de los datos cumple la Política de Datos del Usuario de Chrome Web Store, incluidos los requisitos de Uso Limitado: se usan solo para mostrarte tus actividades y avisarte, no se transfieren salvo lo descrito arriba, no se usan para publicidad y ninguna persona los lee.

*The use of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.*

## Cambios y contacto

Los cambios se publican en esta página con su fecha. Si algún día la extensión usara los datos de otra forma, lo diría y volvería a pedir tu consentimiento.

Para dudas o problemas, abre un aviso en [github.com/JohandryViles/foquito/issues](https://github.com/JohandryViles/foquito/issues). Es público: no escribas ahí datos personales.
