// Un semestre inventado en el Moodle de las pruebas, para las imágenes y el video de la tienda.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startFakeMoodle } from '../tests/fake-moodle.mjs';

export const extension = fileURLToPath(new URL('../.output/chrome-mv3-e2e', import.meta.url));
export const out = fileURLToPath(new URL('../docs/tienda', import.meta.url));
export const icon = readFileSync(new URL('icon.svg', import.meta.url), 'utf8');

const COURSES = { 1: 'Desarrollo Móvil', 2: 'Base de Datos II', 3: 'Ingeniería de Requisitos', 4: 'Estadística' };
/** Hoy más `days`, a esa hora, en segundos. */
const at = (days, hours, minutes = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return Math.floor(date.setHours(hours, minutes, 0, 0) / 1000);
};
export const TITLE = 'Práctica 4: Agenda de contactos';
const config = (plugin, options) => Object.entries(options).map(([name, value]) => ({ plugin, subtype: 'assignsubmission', name, value: String(value) }));
const assignment = {
  id: 1, cmid: 11, course: 1, name: TITLE, duedate: at(0, 23, 59), allowsubmissionsfromdate: 0, cutoffdate: 0, grade: 10, nosubmissions: 0, timelimit: 0, teamsubmission: 0,
  intro: '<h3>Objetivo</h3><p>Crear una agenda que guarde los contactos en el teléfono con <strong>Room</strong>.</p><ol><li>Lista con buscador.</li><li>Formulario para crear y editar.</li></ol>',
  introfiles: [], introattachments: [], configs: config('file', { enabled: 1, maxfilesubmissions: 1, maxsubmissionsizebytes: 20_971_520, filetypeslist: '.zip' }),
};
const grade = (id, itemname, itemmodule, categoryid, gradeformatted, feedback = '') =>
  ({ id, itemname, itemtype: 'mod', itemmodule, iteminstance: id, categoryid, cmid: id, gradeformatted, grademax: 10, feedback });
const total = (itemtype, iteminstance, gradeformatted) => ({ id: iteminstance, itemname: null, itemtype, iteminstance, categoryid: null, gradeformatted, grademax: 10, feedback: '' });
const row = (id, name) => ({ itemname: { id: `cat_${id}_56`, content: `<span>${name}</span>` } });

export const moodle = await startFakeMoodle({
  core_course_get_enrolled_courses_by_timeline_classification: () => ({ courses: Object.entries(COURSES).map(([id, fullname]) => ({ id: Number(id), fullname, enddate: 0, startdate: 0 })) }),
  gradereport_overview_get_course_grades: () => ({ grades: [{ courseid: 1, grade: '9,10' }] }),
  core_course_get_contents: () => [{ id: 1, section: 0, name: 'General', summary: '', uservisible: true, modules: [
    { id: 11, modname: 'assign', name: TITLE, instance: 1, url: `${moodle.base}/mod/assign/view.php?id=11`, uservisible: true, visibleoncoursepage: 1, dates: [], completion: 0, contents: [] },
  ] }],
  mod_assign_get_assignments: () => ({ courses: [{ id: 1, assignments: [assignment] }] }),
  mod_assign_get_submission_status: () => ({ lastattempt: { submission: null, extensionduedate: 0, gradingstatus: 'notgraded', canedit: true, cansubmit: false } }),
  gradereport_user_get_grade_items: () => ({ usergrades: [{ userid: 56, gradeitems: [
    grade(21, 'Práctica 1: Primera pantalla', 'assign', 91, '9,50', '<p>Muy buen trabajo. Falta comentar el código.</p>'),
    grade(22, 'Práctica 2: Navegación', 'assign', 91, '10,00'),
    grade(23, 'Evaluación del primer parcial', 'quiz', 91, '8,75'),
    total('category', 91, '9,42'),
    grade(24, 'Práctica 3: Lista de notas', 'assign', 92, '9,25'),
    grade(11, TITLE, 'assign', 92, '-'),
    total('category', 92, '9,25'),
    total('course', 90, '9,33'),
  ] }] }),
  gradereport_user_get_grades_table: () => ({ tables: [{ tabledata: [row(90, 'Desarrollo Móvil'), row(91, 'Primer parcial'), row(92, 'Segundo parcial')] }] }),
});
const event = (id, course, kind, title, due) => ({ ...moodle.event(id, kind, kind === 'quiz' ? 'close' : 'due', title, due, 'Abrir'), course: { id: course, fullname: COURSES[course] } });
moodle.state.events = [
  event(11, 1, 'assign', TITLE, at(0, 23, 59)),
  event(12, 2, 'quiz', 'Cuestionario: Consultas SQL', at(1, 20)),
  event(13, 3, 'assign', 'Historias de usuario', at(1, 23, 59)),
  event(14, 4, 'assign', 'Taller: Distribución normal', at(6, 18)),
  event(15, 2, 'assign', 'Modelo entidad-relación', at(8, 18)),
];
