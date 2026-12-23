# Publicar Foquito en Chrome Web Store

**Ya está publicada:** [Foquito en Chrome Web Store](https://chromewebstore.google.com/detail/foquito/jdclknoeogfmioilkgjojaapjafkmfci). Lo que sigue es lo que se puso en cada parte de la ficha, para revisarla o cambiarla. Para subir una versión nueva, ve a [Actualizarla](#actualizarla).

Guía en el orden del [panel de desarrollador](https://chrome.google.com/webstore/devconsole), con los textos listos para copiar. Los nombres van en inglés, como salen en la documentación, porque la traducción del panel cambia.

Si cambia lo que hace la extensión, se cambian también aquí y en la [política de privacidad](../PRIVACIDAD.md): la tienda exige que coincidan.

## 1. La cuenta

1. **Elige la cuenta de Google.** Su correo [no se puede cambiar después](https://developer.chrome.com/docs/webstore/register), y Google sugiere usar una solo para publicar.
2. **Activa la [verificación en dos pasos](https://myaccount.google.com/signinoptions/two-step-verification).** Sin ella [no se puede publicar ni actualizar](https://developer.chrome.com/docs/webstore/program-policies/two-step-verification).
3. **Regístrate.** Entra al panel, marca «I have read and agree to the Developer Agreement and Policies» y pulsa «Pay registration fee»: son 5 dólares, una sola vez.
4. **Completa el perfil** en la página de la cuenta, «Account» o «Settings»:
   - «Publisher display name»: el nombre que verán todos.
   - «Contact email address»: escríbelo y abre el enlace que te llega. [Se muestra en la ficha](https://developer.chrome.com/docs/webstore/set-up-account).
   - «Trader declaration»: [es obligatorio elegir](https://developer.chrome.com/docs/webstore/program-policies/trader-verification-faq). «Trader» es quien publica como parte de su negocio, empresa o profesión, y su nombre, dirección y teléfono se hacen públicos. Si no es tu caso, «This is a non-trader account».
   - «Address»: solo hace falta si vendes algo.
   - En «Notifications», activa «Item published» e «Item staged».

## 2. El paquete

1. Busca «Foquito» en la [tienda](https://chromewebstore.google.com), por si otra extensión ya usa el nombre.
2. Descarga `foquito-0.1.0-chrome.zip` de la [última versión](https://github.com/JohandryViles/foquito/releases/latest). No lo descomprimas.
3. En el panel pulsa «Add new item», elige el ZIP y pulsa «Upload».

El nombre, el resumen y la versión salen del paquete.

## 3. Store listing

**Description**

```text
Foquito te muestra lo que tienes por entregar en el Moodle de la ULEAM y te avisa antes de que venza, sin que entres a la página a cada rato.

UN FOCO EN LA BARRA
• Apagado: no tienes nada por entregar.
• Prendido: tienes algo por entregar.
• En rojo: algo vence en menos de 24 horas.

QUÉ PUEDES HACER
• Ver las tareas y los cuestionarios con fecha de todas tus materias. Arriba, lo primero que vence.
• Abrir una tarea y leer sus instrucciones, archivos, fechas, lo que entregaste, la nota y los comentarios.
• Recorrer tus materias: contenido, avisos, foros y calificaciones.
• Recibir recordatorios 24, 6 y 1 hora antes, y otro con la antelación que elijas. Llegan mientras el navegador está abierto.
• Llevar una actividad a Google Calendar™ ya escrita, o añadir todas las fechas de una vez.

QUÉ NECESITAS
Una cuenta de estudiante en aulavirtualmoodle.uleam.edu.ec. Inicias sesión en esa página, como siempre, y Foquito sigue conectado durante semanas, aunque la cierres. Para entregar una tarea o resolver un cuestionario te lleva a su página.
¿Estudias en otro lugar? Escribe la dirección de tu aula virtual y el navegador te pedirá permiso solo para ese sitio. Si allí no dan acceso a las aplicaciones, verás tus pendientes, pero no las materias ni las notas.

TU PRIVACIDAD
• Lee tus actividades, materias, entregas, foros, comentarios y calificaciones, y usa tu número de usuario y una clave de acceso. Solo para mostrártelos, avisarte y, si lo pides, llevarlos a tu calendario.
• Antes de leer nada te lo explica y espera a que aceptes.
• Nunca pide ni guarda tu contraseña.
• Lo que guarda queda cifrado en tu navegador. El autor no recibe nada.
• Solo lee: no entrega ni cambia nada. Chrome avisa que podría cambiar tus datos en ese sitio porque usa el mismo texto para cualquier acceso.
• Puedes borrar lo guardado con un botón.
Política de privacidad: https://github.com/JohandryViles/foquito/blob/main/PRIVACIDAD.md

Es gratis y nada se bloquea por no pagar. «Invítame un café» e «Invítame un pan» abren el PayPal del autor: son voluntarios.

Elaborado por Johandry Viles. Extensión no oficial: no la hacen ni la respaldan la ULEAM ni Moodle, marca registrada de Moodle Pty Ltd. Google Calendar es una marca de Google LLC; su uso está sujeto a los Permisos de Google.
```

| Campo | Qué poner |
|---|---|
| Category | Education |
| Language | Español (Latinoamérica) |
| Store icon | [`public/icon/128.png`](../public/icon/128.png) |
| Screenshots | De [`1-pendientes.png`](tienda/1-pendientes.png) a [`5-recordatorios.png`](tienda/5-recordatorios.png), en ese orden |
| Small promo tile | [`promo.png`](tienda/promo.png) |
| Homepage URL | https://github.com/JohandryViles/foquito |
| Support URL | https://github.com/JohandryViles/foquito/issues |
| Mature content | Apagado |

Los demás campos son opcionales: déjalos vacíos.

El nombre no lleva «Moodle» porque sus [normas de marca](https://github.com/moodle/moodle/blob/main/TRADEMARK.txt) no lo permiten en el nombre de un programa. En la descripción sí, y pocas veces: repetir una palabra [cuenta como spam](https://developer.chrome.com/docs/webstore/program-policies/spam-faq).

Pulsa «Save draft».

## 4. Privacy

**Single purpose description**

```text
Mostrar al estudiante sus actividades, materias y calificaciones de Moodle, y recordarle lo que está por vencer, sin entrar a la página.
```

**Permission justification: storage**

```text
Guarda en el navegador, cifrados, los pendientes, la clave de acceso que Moodle da al estudiante y sus ajustes. Así la lista se ve al instante y los recordatorios funcionan sin iniciar sesión cada vez. En la memoria de la sesión, que se borra al cerrar el navegador, quedan las materias y tareas que se abrieron.
```

**Permission justification: alarms**

```text
Actualiza la lista cada 30 minutos y programa los recordatorios a la hora que eligió el estudiante.
```

**Permission justification: notifications**

```text
Muestra los recordatorios de lo que está por vencer y avisa cuando hay que volver a entrar a Moodle.
```

**Host permission justification**

```text
https://aulavirtualmoodle.uleam.edu.ec/* es el Moodle de la ULEAM, para la que está pensada. De ahí lee las actividades, materias, entregas y calificaciones del estudiante.
https://*/* es opcional y no da acceso a ningún sitio al instalar. Cada institución tiene su Moodle en su propio dominio, que solo se conoce cuando el estudiante lo escribe en los ajustes. Al pulsar «Aceptar y conectar» se llama a chrome.permissions.request con ese único dominio y Chrome lo confirma con el usuario; nunca se pide https://*/*. El permiso se retira al cambiar de Moodle o al borrar los datos.
No basta con activeTab: la lista y los recordatorios se actualizan aunque no haya una pestaña de Moodle abierta. No inserta código en las páginas ni modifica nada.
```

Si el panel muestra un cuadro por sitio, va cada párrafo en el suyo y el último en los dos.

**Remote code:** «No, I am not using remote code». Todo el código va en el paquete, sin reducir ni ofuscar.

**Data usage.** Marca estas cuatro:

- «Personally identifiable information»: el número de usuario en Moodle y los nombres de quienes escriben en los foros.
- «Authentication information»: la clave de acceso que da Moodle. Nunca la contraseña.
- «Personal communications»: los mensajes de los foros y los comentarios de los docentes.
- «Website content»: actividades, materias, entregas y calificaciones.

Marca también las tres certificaciones de abajo: los datos no se venden ni se ceden, no se usan para otra cosa y no se usan para evaluar créditos.

**Privacy policy URL**

```text
https://github.com/JohandryViles/foquito/blob/main/PRIVACIDAD.md
```

Pulsa «Save draft».

## 5. Distribution

- Payments: «Free of charge». Sin compras dentro de la extensión.
- Visibility: «Public».
- Distribution: «All regions».

Pulsa «Save draft».

## 6. Test instructions

Quien revisa no tiene cuenta en la ULEAM, así que se le ofrece la [demostración pública de Moodle](https://school.moodledemo.net) y un [recorrido en video](https://johandryviles.github.io/foquito/tienda/recorrido.mp4) con datos inventados. **Nunca pongas aquí tu cuenta.**

- Username: `student`
- Password: `moodle26`. Compruébala el día que envíes la extensión: sale en la [página de acceso](https://school.moodledemo.net/login/index.php) de la demostración y la cambian cada cierto tiempo.
- Additional instructions, en inglés porque quizá no lean español:

```text
No ULEAM account needed: use Moodle's public demo.
1. In the settings (they open on install) type https://school.moodledemo.net, click "Aceptar y conectar" and allow the site.
2. Click "Entra a Moodle", press "Log in" there, use the account above (also shown there) and return to the settings.
3. Open Foquito from the toolbar to see the list.
The demo gives no app access. Courses and grades are in this video: https://johandryviles.github.io/foquito/tienda/recorrido.mp4
```

Pulsa «Save changes».

## 7. Enviar

1. Pulsa «Submit for review». Si está gris, «Why can't I submit?» dice qué falta.
2. En la ventana que sale, deja marcado «Publish … automatically» para que se publique al aprobarla. Si lo desmarcas, tienes [30 días](https://developer.chrome.com/docs/webstore/publish) para publicarla tú; después vuelve a ser un borrador.
3. Espera. [Suele tardar unos días](https://developer.chrome.com/docs/webstore/review-process) y puede llegar a varias semanas. Alarga la revisión que la cuenta sea nueva y que la extensión pueda pedir permiso para otros sitios. Si pasan tres semanas, escribe a [soporte](https://support.google.com/chrome_webstore/contact/one_stop_support).
4. Si la rechazan, llega un correo con el motivo y el detalle queda en «Status». Corrige lo que digan y envíala otra vez. Si crees que es un error, «Appeal» pide que lo revisen: hay [un intento por cada motivo](https://developer.chrome.com/docs/webstore/program-policies/notification-and-appeals).

## Actualizarla

1. Sube el número de `version` en `package.json` y corre `npm run zip`: crea `.output/foquito-<versión>-chrome.zip`.
2. En «Package» pulsa «Upload new package», elige el ZIP nuevo y pulsa «Submit for review».
3. En GitHub, crea una publicación con ese mismo ZIP: `gh release create v<versión> .output/foquito-<versión>-chrome.zip`. En sus notas, manda a instalarla desde la [tienda](https://chromewebstore.google.com/detail/foquito/jdclknoeogfmioilkgjojaapjafkmfci).

GitHub no reproduce videos en sus páginas de archivos: el enlace del recorrido es de GitHub Pages, que publica esta carpeta. Las imágenes se rehacen con `npx wxt build --mode e2e && node scripts/store-images.mjs`, y el video con `node scripts/store-video.mjs`, que necesita ffmpeg. Usan datos inventados.
