import { fileSize, type FileInfo } from './files';
import { capitalize, dateTime, dueDate, duration, plural } from './format';
import { type Call, fetchFile, MoodleError } from './moodle';
import { courseName, plain } from './text';

// Todos los campos «text» traen HTML de Moodle sin limpiar: solo se muestran con <Html>.

const millis = (seconds: unknown) => (Number(seconds) > 0 ? Number(seconds) * 1000 : undefined);
/** Moodle escribe «-» cuando no hay nota. */
const score = (value: unknown) => plain(value).replace(/^-$/, '');

/* ---------- Materias ---------- */

export interface Course {
  id: number;
  name: string;
  /** Terminada o de un periodo anterior. */
  past: boolean;
  /** Nota acumulada según Moodle; vacía si todavía no hay. */
  grade: string;
}

/** El periodo que la ULEAM pone al final del nombre: «--20262-1» es el segundo de 2026. */
const PERIOD = /--(\d{5})-\d+\s*$/;

export async function fetchCourses(call: Call, now = Date.now()): Promise<Course[]> {
  const [{ courses }, grades] = await Promise.all([
    call('core_course_get_enrolled_courses_by_timeline_classification', { classification: 'all' }),
    // Sin las notas la lista sigue sirviendo.
    call('gradereport_overview_get_course_grades').then((reply) => reply.grades, () => []),
  ]);
  const totals = new Map<number, string>(grades.map((item: any) => [item.courseid, score(item.grade)]));
  const period = (course: any) => Number(plain(course.fullname).match(PERIOD)?.[1] ?? 0);
  const ended = (course: any) => (millis(course.enddate) ?? Infinity) < now;
  const current = Math.max(0, ...courses.filter((course: any) => !ended(course)).map(period));
  return courses
    .map((course: any): Course => ({
      id: course.id,
      name: courseName(course.fullname),
      past: ended(course) || (period(course) > 0 && period(course) < current),
      grade: totals.get(course.id) ?? '',
    }))
    .sort((a: Course, b: Course) => a.name.localeCompare(b.name, 'es', { numeric: true }));
}

/* ---------- Contenido de una materia ---------- */

export interface Item {
  id: number;
  module: string;
  name: string;
  url: string;
  text: string;
  files: FileInfo[];
  /** Destino de un recurso de tipo enlace. */
  link: string;
  dueAt?: number;
  done: boolean;
  /** Por qué todavía no se puede abrir. */
  locked: string;
  /** Subsección a la que pertenece. */
  group: string;
}

export interface Section {
  id: number;
  name: string;
  text: string;
  items: Item[];
}

const toFiles = (raw: any[] = []): FileInfo[] =>
  raw.map((file) => ({ name: String(file.filename), url: String(file.fileurl ?? file.url), size: Number(file.filesize) || 0 }));

const CLOSING = /due|close|deadline|submissionend/;

function toItem(raw: any, group = ''): Item[] {
  const locked = raw.uservisible === false ? plain(raw.availabilityinfo) : '';
  if ((raw.uservisible === false && !locked) || raw.visibleoncoursepage === 0) return [];
  const holdsFiles = raw.modname === 'resource' || raw.modname === 'folder';
  return [{
    id: raw.id,
    module: raw.modname,
    name: plain(raw.name),
    url: raw.url ?? '',
    text: raw.description ?? '',
    files: holdsFiles ? toFiles(raw.contents) : [],
    link: raw.modname === 'url' ? raw.contents?.[0]?.fileurl ?? '' : '',
    dueAt: millis(raw.dates?.find((date: any) => CLOSING.test(date.dataid))?.timestamp),
    done: [1, 2].includes(raw.completiondata?.state),
    locked,
    group,
  }];
}

export async function fetchSections(call: Call, course: number): Promise<Section[]> {
  const raw: any[] = await call('core_course_get_contents', { courseid: course });
  // Una subsección llega dos veces: como módulo vacío en su sitio y, aparte, como otra sección con el contenido.
  const nested = new Map(raw.filter((section) => section.component === 'mod_subsection').map((section) => [section.itemid, section]));
  const items = (section: any, group?: string): Item[] =>
    (section?.modules ?? []).flatMap((module: any) =>
      module.modname === 'subsection' ? items(nested.get(module.instance), plain(module.name)) : toItem(module, group));
  return raw
    .filter((section) => !section.component && section.uservisible !== false)
    .map((section) => ({ id: section.id, name: plain(section.name), text: section.summary ?? '', items: items(section) }))
    .filter((section) => section.items.length > 0 || plain(section.text));
}

/* ---------- Calificaciones ---------- */

export interface Grade {
  name: string;
  value: string;
  /** Vacío si la nota no es un número. */
  max: string;
  text: string;
  /** Id de la actividad, si la nota es de una. */
  activity?: number;
  module: string;
}

export interface GradeGroup {
  name: string;
  total?: Grade;
  items: Grade[];
}

export interface Grades {
  total?: Grade;
  groups: GradeGroup[];
}

const toGrade = (row: any): Grade => {
  const value = score(row.gradeformatted);
  return {
    name: plain(row.itemname),
    value,
    max: /^[\d.,\s]*$/.test(value) && row.grademax > 0 ? Number(row.grademax).toLocaleString('es-EC') : '',
    text: row.feedback ?? '',
    activity: row.cmid,
    module: row.itemmodule ?? '',
  };
};

async function categoryNames(call: Call, user: number, course: number): Promise<Map<number, string>> {
  const { tables } = await call('gradereport_user_get_grades_table', { courseid: course, userid: user });
  const names = new Map<number, string>();
  for (const row of tables[0]?.tabledata ?? []) {
    const id = String(row.itemname?.id).match(/^cat_(\d+)_/)?.[1];
    if (id) names.set(Number(id), plain(row.itemname.content));
  }
  return names;
}

async function gradeRows(call: Call, user: number, course: number): Promise<any[]> {
  const { usergrades } = await call('gradereport_user_get_grade_items', { courseid: course, userid: user });
  return usergrades[0]?.gradeitems ?? [];
}

/** Vacía si la actividad no tiene nota. */
export const fetchGrade = async (call: Call, user: number, course: number, id: number): Promise<string> =>
  score((await gradeRows(call, user, course)).find((row) => row.cmid === id)?.gradeformatted);

export async function fetchGrades(call: Call, user: number, course: number): Promise<Grades> {
  const rows = await gradeRows(call, user, course);
  const isCategory = (row: any) => row.itemtype === 'category';
  // Según la versión de Moodle, las categorías llegan sin nombre y hay que sacarlo de la tabla del informe.
  const names = rows.some((row) => isCategory(row) && !plain(row.itemname))
    ? await categoryNames(call, user, course).catch(() => new Map<number, string>())
    : new Map<number, string>();
  const total = rows.find((row) => row.itemtype === 'course');
  // Primero lo que no está en ninguna categoría, que Moodle cuelga de la materia entera.
  const groups = new Map<number, GradeGroup>([[total?.iteminstance ?? 0, { name: '', items: [] }]]);
  const group = (id: number) => {
    if (!groups.has(id)) groups.set(id, { name: '', items: [] });
    return groups.get(id)!;
  };
  for (const row of rows) {
    if (row === total) continue;
    if (!isCategory(row)) group(row.categoryid).items.push(toGrade(row));
    else Object.assign(group(row.iteminstance), { name: plain(row.itemname) || names.get(row.iteminstance) || 'Otras notas', total: toGrade(row) });
  }
  return { total: total && toGrade(total), groups: [...groups.values()].filter((item) => item.items.length || item.total?.value) };
}

/* ---------- Una actividad ---------- */

export interface Fact {
  label: string;
  value: string;
}

export interface Work {
  /** `graded`: ya tiene nota y pasó la fecha, así que no queda nada pendiente aunque no se entregara en línea. */
  state: 'new' | 'draft' | 'submitted' | 'graded';
  /** Moodle todavía deja entregar o cambiar lo entregado. */
  open: boolean;
  at?: number;
  text: string;
  files: FileInfo[];
}

export interface Review {
  value: string;
  max: string;
  text: string;
  files: FileInfo[];
}

export interface Post {
  id: number;
  title: string;
  author: string;
  at: number;
  text: string;
  files: FileInfo[];
  replies: number;
}

export interface Chapter {
  title: string;
  url: string;
}

export interface Activity {
  name: string;
  text: string;
  files: FileInfo[];
  link: string;
  dueAt?: number;
  /** Lo demás que conviene saber antes de empezar, en orden. */
  facts: Fact[];
  /** Solo en las tareas que se entregan en línea. */
  work?: Work;
  review?: Review;
  posts: Post[];
  /** Conversaciones del foro que no caben en `posts`. */
  morePosts: number;
  chapters: Chapter[];
}

const pluginText = (plugins: any[] = []) =>
  plugins.flatMap((plugin) => plugin.editorfields ?? []).map((field) => field.text).filter((text) => plain(text)).join('');
/** Los demás complementos solo listan los archivos incrustados en su texto. */
const pluginFiles = (plugins: any[] = []) =>
  plugins.flatMap(({ type, fileareas = [] }) =>
    // El anotador de PDF guarda también sus páginas y sellos: lo que devuelve el docente es «download».
    fileareas.filter(({ area }: any) => type === 'file' || (type === 'editpdf' && area === 'download')))
    .flatMap((area) => toFiles(area.files));

/** Los grupos de archivos con que Moodle deja elegir qué se puede entregar. */
const FILE_GROUPS: Record<string, string> = {
  archive: 'comprimidos', audio: 'audio', document: 'documentos', image: 'imágenes', presentation: 'presentaciones',
  sourcecode: 'código', spreadsheet: 'hojas de cálculo', video: 'video', web_image: 'imágenes', web_video: 'video',
};

function requirements({ configs = [], nosubmissions }: any): string {
  if (nosubmissions) return 'No se entrega en línea';
  const option = (plugin: string, name: string) =>
    configs.find((item: any) => item.subtype === 'assignsubmission' && item.plugin === plugin && item.name === name)?.value;
  const parts: string[] = [];
  if (option('file', 'enabled') === '1') {
    const max = Number(option('file', 'maxfilesubmissions'));
    const types = String(option('file', 'filetypeslist') ?? '').split(/[\s,;]+/).filter((type) => type && type !== '*')
      .map((type) => FILE_GROUPS[type] ?? type).join(', ');
    const size = Number(option('file', 'maxsubmissionsizebytes'));
    parts.push([max > 1 ? `hasta ${max} archivos` : '1 archivo', types && `(${types})`, size > 0 && `de máximo ${fileSize(size)}`].filter(Boolean).join(' '));
  }
  if (option('onlinetext', 'enabled') === '1') {
    parts.push(option('onlinetext', 'wordlimitenabled') === '1' ? `texto de máximo ${option('onlinetext', 'wordlimit')} palabras` : 'texto en línea');
  }
  return capitalize(parts.join(' y '));
}

/** Que una actividad ya abrió se sabe: se está viendo. */
const opening = (at: number | undefined, now: number): Fact => ({ label: 'Abre', value: at && at > now ? dateTime(at) : '' });

interface Assignment extends Pick<Activity, 'dueAt' | 'facts' | 'work' | 'review'> {
  detail: any;
}

export async function readAssignment(call: Call, course: number, id: number, now = Date.now()): Promise<Assignment> {
  const { courses } = await call('mod_assign_get_assignments', { courseids: [course] });
  const detail = courses.flatMap((item: any) => item.assignments).find((item: any) => item.cmid === id);
  if (!detail) throw new MoodleError('Moodle ya no muestra esta tarea.');
  const status = await call('mod_assign_get_submission_status', { assignid: detail.id });
  const attempt = status.lastattempt ?? {};
  const current = attempt.teamsubmission ?? attempt.submission;
  const handedIn = current?.status === 'submitted';
  const draft = current?.status === 'draft';
  // Al calificar, Moodle puede abrir otro intento vacío: lo entregado queda en el anterior.
  const sent = handedIn || draft ? current
    : status.previousattempts?.find((item: any) => item.submission?.status === 'submitted')?.submission;
  const feedback = status.feedback;
  const [value = '', max = ''] = score(feedback?.gradefordisplay).replace(/[.,]0+$/, '').split(' / ');
  const dueAt = millis(attempt.extensionduedate) ?? millis(detail.duedate);
  const cutoff = millis(detail.cutoffdate);
  const work: Work = {
    state: handedIn ? 'submitted' : value && !(dueAt && dueAt > now) ? 'graded' : draft ? 'draft' : 'new',
    open: !!(attempt.canedit || attempt.cansubmit),
    at: handedIn || draft ? millis(current.timemodified) : undefined,
    text: pluginText(sent?.plugins),
    files: pluginFiles(sent?.plugins),
  };
  const facts: Fact[] = [
    { label: 'Con retraso', value: dueAt && cutoff && cutoff > dueAt ? `hasta el ${dueDate(cutoff)}` : '' },
    opening(millis(detail.allowsubmissionsfromdate), now),
    { label: 'Entrega', value: requirements(detail) },
    { label: 'Tiempo', value: detail.timelimit > 0 ? duration(detail.timelimit * 1000) : '' },
    { label: 'Grupo', value: detail.teamsubmission ? 'Se entrega en grupo' : '' },
  ];
  return {
    detail: { ...detail, activity: status.assignmentdata?.activity ?? detail.activity, extra: status.assignmentdata?.attachments?.activity },
    dueAt,
    facts,
    ...(detail.nosubmissions ? {} : { work }),
    ...(feedback ? { review: { value, max, text: pluginText(feedback.plugins), files: pluginFiles(feedback.plugins) } } : {}),
  };
}

const PLURAL: Record<string, string> = { data: 'databases', glossary: 'glossaries', h5pactivity: 'h5pactivities', quiz: 'quizzes' };

/** Los datos propios de una actividad. Cada módulo tiene su servicio, pero todos responden con la misma forma. */
async function readRecord(call: Call, course: number, module: string, id: number): Promise<any> {
  const reply = await call(`mod_${module}_get_${PLURAL[module] ?? `${module}s`}_by_courses`, { courseids: [course] });
  // Los foros llaman «cmid» a lo que los demás llaman «coursemodule».
  return Object.values<any>(reply).flat().find((item) => (item?.coursemodule ?? item?.cmid) === id);
}

function quizFacts(quiz: any, now: number): Fact[] {
  return [
    opening(millis(quiz.timeopen), now),
    { label: 'Tiempo', value: quiz.timelimit > 0 ? duration(quiz.timelimit * 1000) : 'Sin límite' },
    { label: 'Intentos', value: quiz.attempts > 0 ? plural(quiz.attempts, 'permitido', 'permitidos') : 'Sin límite' },
  ];
}

const MAX_POSTS = 100;
const readDiscussions = async (call: Call, forum: number): Promise<any[]> =>
  (await call('mod_forum_get_forum_discussions', { forumid: forum, page: 0, perpage: MAX_POSTS })).discussions;

async function readPosts(call: Call, user: number, forum: number): Promise<Post[]> {
  return (await readDiscussions(call, forum)).map((post): Post => ({
    id: post.discussion,
    title: plain(post.name),
    author: post.userid === user ? 'Tú' : plain(post.userfullname),
    at: post.created * 1000,
    text: post.message ?? '',
    files: toFiles(post.attachments),
    replies: Number(post.numreplies) || 0,
  }));
}

/** Si el foro ya cerró o el estudiante ya participó. Moodle no lo dice y lo deja en la lista de pendientes. */
export async function isForumDone(call: Call, user: number, course: number, id: number, now = Date.now()): Promise<boolean> {
  const forum = await readRecord(call, course, 'forum', id);
  if (!forum) return false;
  if ((millis(forum.cutoffdate) ?? Infinity) < now) return true;
  const discussions = await readDiscussions(call, forum.id);
  if (discussions.some((item) => item.userid === user)) return true;
  // Donde cada estudiante abre su conversación hay muchas, y ya bastaba con lo anterior.
  const answered = discussions.filter((item) => item.numreplies > 0).slice(0, 5);
  const threads = await Promise.all(answered.map((item) => call('mod_forum_get_discussion_posts', { discussionid: item.discussion })));
  return threads.some(({ posts }) => posts.some((post: any) => post.author?.id === user));
}

export async function fetchReplies(call: Call, user: number, discussion: number): Promise<Post[]> {
  const { posts } = await call('mod_forum_get_discussion_posts', { discussionid: discussion, sortby: 'created', sortdirection: 'ASC' });
  // El primer mensaje no responde a nadie: es el que abre la conversación.
  return posts.filter((post: any) => post.hasparent).map((post: any): Post => ({
    id: post.id,
    title: '',
    author: post.author?.id === user ? 'Tú' : plain(post.author?.fullname),
    at: post.timecreated * 1000,
    text: post.message ?? '',
    files: toFiles(post.attachments),
    replies: 0,
  }));
}

/** El HTML de un capítulo, sin el título con el que empieza. */
export async function fetchChapter(baseUrl: string, token: string, url: string): Promise<string> {
  const html = await (await fetchFile(baseUrl, token, url)).text();
  return html.replace(/^\s*<h\d[^>]*>[\s\S]*?<\/h\d>/, '');
}

export async function fetchActivity(call: Call, user: number, course: number, module: string, id: number, now = Date.now()): Promise<Activity> {
  const [sections, assignment, record, rows] = await Promise.all([
    call('core_course_get_contents', { courseid: course, options: [{ name: 'cmid', value: id }] }),
    module === 'assign' ? readAssignment(call, course, id, now) : null,
    // No todos los módulos ofrecen su descripción, ni todos los docentes muestran las notas.
    module === 'assign' ? null : readRecord(call, course, module, id).catch(() => null),
    gradeRows(call, user, course).catch(() => []),
  ]);
  const raw = sections.flatMap((section: any) => section.modules)[0];
  if (!raw) throw new MoodleError('Esta actividad ya no está disponible.');
  const [item] = toItem(raw);
  const detail = assignment?.detail ?? record ?? {};
  const row = rows.find((entry) => entry.cmid === id);
  const grade = row && toGrade(row);
  const dueAt = assignment ? assignment.dueAt : millis(record?.timeclose) ?? item?.dueAt;
  // Las fechas de los demás módulos llegan con su rótulo ya escrito.
  const facts: Fact[] = assignment?.facts ?? (module === 'quiz' && record
    ? quizFacts(record, now)
    : (raw.dates ?? []).filter((date: any) => date.timestamp * 1000 > now && millis(date.timestamp) !== dueAt)
      .map((date: any) => ({ label: plain(date.label).replace(/:$/, ''), value: dateTime(date.timestamp * 1000) })));
  // Si Moodle abrió otro intento, el comentario del docente solo queda en las calificaciones.
  const review = assignment?.review
    ? { ...assignment.review, text: assignment.review.text || (grade?.text ?? '') }
    : grade?.value ? { ...grade, files: [] } : undefined;
  const posts = module === 'forum' && record ? await readPosts(call, user, record.id) : [];
  return {
    name: plain(raw.name),
    text: [detail.intro ?? item?.text, detail.activity, detail.content].filter(Boolean).join(''),
    files: [...toFiles(detail.introattachments), ...toFiles(detail.extra), ...(item?.files ?? [])],
    link: item?.link ?? '',
    dueAt,
    facts: facts.filter((fact) => fact.value),
    work: assignment?.work,
    review,
    posts,
    morePosts: posts.length === MAX_POSTS ? Math.max(0, (Number(record.numdiscussions) || 0) - MAX_POSTS) : 0,
    chapters: (raw.contents ?? []).filter((file: any) => module === 'book' && file.filename === 'index.html')
      .map((file: any): Chapter => ({ title: plain(file.content), url: String(file.fileurl) })),
  };
}
