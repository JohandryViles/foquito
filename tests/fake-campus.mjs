// Lo que responden los servicios de Moodle sobre materias, actividades y notas, con la forma que tienen en Moodle 4.5.
const HOUR = 3600;
const DAY = 24 * HOUR;

export function createCampus(base, now, state) {
  const file = (path, filesize) => ({ type: 'file', filename: decodeURIComponent(path.split('/').at(-1)), filesize, fileurl: `${base}/webservice/pluginfile.php/${path}` });
  const module = (id, modname, name, extra = {}) => ({
    id, modname, name, instance: id + 1000, url: `${base}/mod/${modname}/view.php?id=${id}`, visible: 1, uservisible: true, visibleoncoursepage: 1,
    availabilityinfo: null, description: null, dates: [], completion: 0, contents: [], ...extra,
  });
  const due = (timestamp, dataid = 'duedate', label = 'Cierre:') => [{ label, timestamp, dataid }];
  const done = { completion: 2, completiondata: { state: 1 } };

  const sections = [
    { id: 1, section: 0, name: 'General', summary: '<p>Clases los martes y jueves de 18:00 a 20:00.</p>', modules: [
      module(30, 'forum', 'Avisos'),
      module(20, 'resource', 'Sílabo', { contents: [file('20/mod_resource/content/1/s%C3%ADlabo.pdf', 251_904)], ...done }),
      module(22, 'url', 'Sala de Zoom', { contents: [{ type: 'url', filename: 'Sala', filesize: 0, fileurl: 'https://uleam.zoom.us/j/123' }], description: '<p>Clave: <strong>movil</strong></p>' }),
    ] },
    { id: 2, section: 1, name: 'Unidad 1: Interfaces', summary: '', modules: [
      module(19, 'label', 'Lean esto', { url: undefined, description: '<p>Lean el material <em>antes</em> de la clase.</p>' }),
      module(21, 'page', 'Lectura: corrutinas'),
      module(23, 'folder', 'Ejemplos de clase', { contents: [file('23/mod_folder/content/1/ejemplo%201.zip', 1_572_864), file('23/mod_folder/content/1/diagrama.png', 40_960)] }),
      module(24, 'subsection', 'Refuerzo', { instance: 7, url: undefined }),
      module(11, 'assign', 'Práctica 3: App con Compose', { dates: due(now + 72 * HOUR) }),
      module(12, 'assign', 'Ensayo entregado', { dates: due(now + 48 * HOUR), ...done }),
      module(13, 'assign', 'Informe en borrador', { dates: due(now + 90 * HOUR) }),
    ] },
    { id: 3, section: 2, name: 'Unidad 2: Datos', summary: '', modules: [
      module(41, 'quiz', 'Evaluación 1', { dates: due(now + 30 * HOUR, 'timeclose') }),
      module(31, 'forum', 'Foro &amp; debate', { dates: due(now - 50 * HOUR) }),
      module(42, 'quiz', 'Evaluación 2', { uservisible: false, availabilityinfo: 'No disponible hasta que <strong>Evaluación 1</strong> se complete' }),
      module(43, 'quiz', 'Oculta para estudiantes', { uservisible: false }),
      module(44, 'lesson', 'Lección: Room', { dates: [{ label: 'Abrió:', timestamp: now - DAY, dataid: 'available' }] }),
      module(26, 'book', 'Manual de Room', { contents: [
        { type: 'content', filename: 'structure', filesize: 0, fileurl: null, content: '[]' },
        { ...file('26/mod_book/chapter/1/index.html', 0), content: 'Entidades' },
        { ...file('26/mod_book/chapter/2/index.html', 0), content: 'Consultas &amp; relaciones' },
        file('26/mod_book/chapter/2/esquema.png', 9_000),
      ] }),
      module(14, 'assign', 'Exposición oral', { dates: due(now - 40 * HOUR) }),
      module(15, 'assign', 'Taller en clase', { dates: due(now - 72 * HOUR) }),
      module(16, 'assign', 'Proyecto por intentos', { dates: due(now - 96 * HOUR) }),
      module(34, 'forum', 'Presentaciones'),
      module(50, 'attendance', 'Asistencia'),
    ] },
    { id: 9, section: 3, name: 'Refuerzo', component: 'mod_subsection', itemid: 7, summary: '', modules: [module(25, 'resource', 'Guía de estados', { contents: [file('25/mod_resource/content/1/gu%C3%ADa.docx', 88_064)] })] },
  ].map((section) => ({ uservisible: true, ...section }));

  const INTRO = `<h3>Objetivo</h3><p>Construir una aplicación de notas con <strong>Jetpack Compose</strong> que guarde los datos en el teléfono.</p><p>&nbsp;</p>
    <ol><li>Pantalla con la lista de notas.</li><li>Formulario para crear y editar.</li><li>Persistencia con Room.</li></ol>
    <p><img src="${base}/webservice/pluginfile.php/11/mod_assign/intro/boceto.png" alt="Boceto" width="96"></p>
    <p>Revisen la <a href="${base}/pluginfile.php/11/mod_assign/intro/gu%C3%ADa%20Room.pdf">guía de Room</a>, el
    <a href="${base}/mod/forum/view.php?id=31">foro de dudas</a> y la <a href="https://developer.android.com/compose">documentación</a>.</p>
    <p>Más ejemplos: https://github.com/android/compose-samples (en inglés) y ${base}/mod/page/view.php?id=21.</p>
    <table><tbody><tr><th>Criterio</th><th>Puntos</th></tr><tr><td>Funciona sin errores</td><td>6</td></tr><tr><td>Código ordenado</td><td>4</td></tr></tbody></table>`;
  // Lo que podría esconder el texto de otra persona.
  const HOSTILE = `<section>Tema 1</section><section>Tema 2</section><p onclick="window.hacked = 1">Las corrutinas simplifican el código asíncrono.</p><script>window.hacked = 2</script>
    <img src="x" onerror="window.hacked = 3"><img src="https://externo.test/pixel.png" alt="Imagen de otro sitio">
    <a href="https://www.uleam.edu.ec/"><img src="https://externo.test/banner.png" alt="Sitio de la universidad"></a>
    <video controls><source src="https://externo.test/clase.mp4"><track default src="https://externo.test/espia.vtt"></video>
    <a href="javascript:window.hacked = 4">enlace raro</a><svg onload="window.hacked = 5"></svg><style>main { display: none }</style>
    <iframe src="https://www.youtube.com/embed/abc123XYZ_-"></iframe>
    <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" alt="Punto">`;

  const config = (plugin, options) => Object.entries(options).map(([name, value]) => ({ plugin, subtype: 'assignsubmission', name, value: String(value) }));
  const assignment = (cmid, name, duedate, extra = {}) => ({
    id: cmid + 1000, cmid, course: 66, name, duedate, allowsubmissionsfromdate: now - 5 * DAY, cutoffdate: 0, grade: 10, nosubmissions: 0, timelimit: 0, teamsubmission: 0,
    intro: '<p>Sigan la guía.</p>', introfiles: [], introattachments: [], configs: config('file', { enabled: 1, maxfilesubmissions: 1, maxsubmissionsizebytes: 0, filetypeslist: '' }), ...extra,
  });
  const assignments = [
    assignment(11, 'Práctica 3: App con Compose', now + 72 * HOUR, {
      intro: INTRO, cutoffdate: now + 96 * HOUR,
      introattachments: [file('11/mod_assign/introattachment/0/r%C3%BAbrica.pdf', 91_136), file('11/mod_assign/introattachment/0/plantilla.docx', 24_576)],
      configs: [...config('file', { enabled: 1, maxfilesubmissions: 2, maxsubmissionsizebytes: 20_971_520, filetypeslist: '.zip,.pdf' }), ...config('onlinetext', { enabled: 1, wordlimitenabled: 1, wordlimit: 200 })],
    }),
    assignment(12, 'Ensayo entregado', now + 48 * HOUR),
    assignment(13, 'Informe en borrador', now + 90 * HOUR, { intro: '' }),
    assignment(14, 'Exposición oral', now - 40 * HOUR, { nosubmissions: 1, configs: [] }),
    assignment(15, 'Taller en clase', now - 72 * HOUR, { configs: config('file', { enabled: 1, maxfilesubmissions: 1, maxsubmissionsizebytes: 0, filetypeslist: 'document,.pdf' }) }),
    assignment(16, 'Proyecto por intentos', now - 96 * HOUR, { teamsubmission: 1, maxattempts: 4 }),
    assignment(17, 'Resumen atrasado', now - 20 * HOUR),
  ];
  const sent = (status, plugins) => ({ status, timemodified: now - 3 * HOUR, plugins });
  const attempt = (submission, extra = {}) => ({ submission, extensionduedate: 0, gradingstatus: 'notgraded', canedit: true, cansubmit: false, ...extra });
  const upload = (area, files) => ({ type: 'file', name: 'Archivos', fileareas: [{ area, files }] });
  const statuses = {
    1011: { lastattempt: attempt(sent('new', [])) },
    1012: {
      lastattempt: attempt(sent('submitted', [upload('submission_files', [file('12/assignsubmission_file/submission_files/9/ensayo.pdf', 184_320)])]), { canedit: false, gradingstatus: 'graded' }),
      feedback: { gradefordisplay: '9,50&nbsp;/&nbsp;10,00', gradeddate: now - HOUR, plugins: [
        { type: 'comments', editorfields: [{ name: 'comments', text: '<p>Muy buen trabajo. Falta citar la segunda fuente.</p>' }], fileareas: [{ area: 'feedback', files: [] }] },
        // El anotador de PDF devuelve también sus archivos internos.
        { type: 'editpdf', fileareas: [
          { area: 'download', files: [file('12/assignfeedback_editpdf/download/9/ensayo%20corregido.pdf', 190_000)] },
          { area: 'combined', files: [file('12/assignfeedback_editpdf/combined/9/combined.pdf', 184_320)] },
          { area: 'pages', files: [file('12/assignfeedback_editpdf/pages/9/image_page0.png', 4_400)] },
          { area: 'stamps', files: [file('12/assignfeedback_editpdf/stamps/9/smile.png', 1_000)] },
        ] },
      ] },
    },
    1013: { lastattempt: attempt(sent('draft', [{ type: 'onlinetext', editorfields: [{ name: 'onlinetext', text: '<p>Avance del informe.</p>' }] }]), { cansubmit: true }) },
    1014: { lastattempt: attempt(null, { canedit: false }) },
    // Se calificó sin entrega en línea: Moodle la sigue dando por pendiente.
    1015: { lastattempt: attempt(sent('new', []), { gradingstatus: 'graded' }), feedback: { gradefordisplay: '10,00&nbsp;/&nbsp;10,00', gradeddate: now - HOUR, plugins: [] } },
    // Al calificar se abrió otro intento, vacío.
    1016: {
      lastattempt: attempt(sent('new', []), { teamsubmission: sent('reopened', []) }),
      feedback: { gradefordisplay: '9,75&nbsp;/&nbsp;10,00', gradeddate: now - HOUR },
      previousattempts: [{ attemptnumber: 0, submission: sent('submitted', [upload('submission_files', [file('16/assignsubmission_file/submission_files/9/proyecto.zip', 900_000)])]) }],
    },
    1017: { lastattempt: attempt(sent('new', [])) },
  };
  const quiz = (cmid, name) => ({ id: cmid + 1000, coursemodule: cmid, name, intro: '<p>Entra lo visto en la <strong>unidad 1</strong>.</p>', timeopen: now - HOUR, timeclose: now + 30 * HOUR, timelimit: 45 * 60, attempts: 2 });

  const grade = (cmid, itemname, itemmodule, categoryid, gradeformatted, extra = {}) =>
    ({ id: cmid, itemname, itemtype: 'mod', itemmodule, iteminstance: cmid + 1000, categoryid, cmid, gradeformatted, grademax: 10, feedback: '', ...extra });
  const category = (iteminstance, gradeformatted) => ({ id: iteminstance + 500, itemname: null, itemtype: 'category', iteminstance, categoryid: null, gradeformatted, grademax: 10, feedback: '' });
  const gradeitems = [
    grade(12, 'Ensayo entregado', 'assign', 86, '9,50', { feedback: '<p>Muy buen trabajo. Falta citar la segunda fuente.</p>' }),
    grade(11, 'Práctica 3: App con Compose', 'assign', 86, '-'),
    grade(15, 'Taller en clase', 'assign', 86, '10,00'),
    grade(16, 'Proyecto por intentos', 'assign', 86, '9,75', { feedback: '<p>Explicaciones claras.</p>' }),
    category(86, '9,50'),
    grade(41, 'Evaluación 1', 'quiz', 87, '<i class="icon fa fa-check" title="Aprobado"></i>7,25'),
    category(87, '7,25'),
    { id: 900, itemname: 'Asistencia', itemtype: 'manual', itemmodule: null, categoryid: 85, gradeformatted: 'Presente', grademax: 2, feedback: '' },
    { id: 901, itemname: null, itemtype: 'course', iteminstance: 85, categoryid: null, gradeformatted: '8,38', grademax: 10, feedback: '' },
  ];
  const row = (id, name) => ({ itemname: { id: `cat_${id}_56`, content: `<div class="category-content"><a href="#"><i title="Colapsar"></i></a><span>${name}</span></div>` } });

  // Moodle 4.5 identifica los foros con «cmid»; los demás módulos, con «coursemodule».
  const forum = (cmid, name, intro = '', extra = {}) => ({ id: cmid + 1000, cmid, name, intro, type: 'general', duedate: 0, cutoffdate: 0, ...extra });
  const discussion = (id, userid, userfullname, hours, name, message, numreplies = 0) =>
    ({ id, discussion: id, userid, userfullname, created: now - hours * HOUR, name, message, numreplies, attachments: [] });
  const students = ['Luis Mera', 'Rosa Chávez', 'Estudiante de Prueba', 'Iván Cedeño', 'Karla Zambrano', 'Pedro Macías', 'Sara Loor'];
  const discussions = {
    1030: [
      discussion(501, 90, 'Ana Vélez', 20, 'Cambio de aula', '<p>El jueves nos vemos en el <strong>laboratorio 4</strong>.</p>', 2),
      discussion(500, 90, 'Ana Vélez', 720, 'Bienvenida', '<p>Bienvenidos al curso.</p>'),
    ],
    1034: students.map((name, index) => discussion(600 + index, 54 + index, name, 30 + index, `Me presento: ${name}`, `<p>Hola, soy ${name}.</p>`)),
  };

  const course = (id, fullname, enddate = 0) => ({ id, fullname, enddate, startdate: 0 });
  return {
    core_webservice_get_site_info: () => ({ userid: 56, sitename: 'Moodle de prueba' }),
    core_calendar_get_calendar_export_token: () => ({ token: 'f'.repeat(40), warnings: [] }),
    core_course_get_enrolled_courses_by_timeline_classification: () => ({ courses: [
      course(66, 'A -- DESARROLLO MÓVIL / SOFTWARE 2024 - NS--1208690--20262-1'),
      course(67, 'B -- BASE DE DATOS II / SOFTWARE 2024 - NS--1208691--20262-1'),
      course(68, 'A -- INGENIERÍA DE REQUISITOS / SOFTWARE 2024 - NS--1208692--20262-1'),
      course(40, 'A -- CÁLCULO DIFERENCIAL / SOFTWARE 2024 - NS--1200001--20261-1'),
      course(41, 'Curso de inglés', now - 60 * DAY),
    ] }),
    gradereport_overview_get_course_grades: () => ({ grades: [{ courseid: 66, grade: '8,38' }, { courseid: 67, grade: '-' }, { courseid: 40, grade: '7,90' }] }),
    // Los números llegan como texto cuando pasan por la red.
    core_course_get_contents: ({ courseid, options }) => {
      if (Number(courseid) !== 66) return [{ id: 100, section: 0, name: 'General', summary: '', uservisible: true, modules: [] }];
      const only = options?.find((option) => option.name === 'cmid')?.value;
      return only ? sections.map((section) => ({ ...section, modules: section.modules.filter((item) => item.id === Number(only)) })) : sections;
    },
    mod_assign_get_assignments: () => ({ courses: [{ id: 66, assignments }] }),
    mod_assign_get_submission_status: ({ assignid }) => {
      const status = statuses[assignid];
      return state.submitted && Number(assignid) === 1011 ? { lastattempt: { ...status.lastattempt, submission: sent('submitted', []) } } : status;
    },
    mod_quiz_get_quizzes_by_courses: () => ({ quizzes: [quiz(41, 'Evaluación 1')], warnings: [] }),
    mod_page_get_pages_by_courses: () => ({ pages: [{ id: 1021, coursemodule: 21, name: 'Lectura: corrutinas', intro: '', content: HOSTILE }] }),
    mod_folder_get_folders_by_courses: () => ({ folders: [{ id: 1023, coursemodule: 23, name: 'Ejemplos de clase', intro: '<p>El código que vimos.</p>' }] }),
    mod_forum_get_forums_by_courses: () => [forum(30, 'Avisos', '', { type: 'news' }), forum(31, 'Foro &amp; debate', '<p>¿Qué patrón prefieren?</p>'), forum(34, 'Presentaciones', '<p>Preséntense.</p>')],
    mod_forum_get_forum_discussions: ({ forumid }) => ({ discussions: discussions[forumid] ?? [] }),
    mod_forum_get_discussion_posts: () => ({ posts: [
      { id: 700, subject: 'Cambio de aula', hasparent: false, author: { id: 90, fullname: 'Ana Vélez' }, timecreated: now - 20 * HOUR, message: '<p>El jueves nos vemos en el <strong>laboratorio 4</strong>.</p>', attachments: [] },
      { id: 701, subject: 'Re: Cambio de aula', hasparent: true, author: { id: 54, fullname: 'Luis Mera' }, timecreated: now - 19 * HOUR, message: '<p>¿A la misma hora?</p>', attachments: [] },
      { id: 702, subject: 'Re: Cambio de aula', hasparent: true, author: { id: 90, fullname: 'Ana Vélez' }, timecreated: now - 18 * HOUR, message: '<p>Sí, a las 18:00.</p>',
        attachments: [{ filename: 'croquis.png', filesize: 20_480, url: `${base}/webservice/pluginfile.php/30/mod_forum/attachment/702/croquis.png` }] },
    ] }),
    gradereport_user_get_grade_items: ({ courseid }) => ({ usergrades: [{ userid: 56, gradeitems: Number(courseid) === 66 ? gradeitems : [] }] }),
    gradereport_user_get_grades_table: () => ({ tables: [{ tabledata: [row(85, 'Desarrollo móvil'), { leader: {} }, row(86, 'Primer parcial'), row(87, 'Segundo parcial'), []] }] }),
  };
}
