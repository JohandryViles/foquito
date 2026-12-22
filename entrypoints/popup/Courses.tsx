import { agenda, tone } from '../../lib/agenda';
import { type Course, fetchCourses, fetchGrades, fetchSections, type Grade, type Item, type Section } from '../../lib/courses';
import { describeFile } from '../../lib/files';
import { dueDay, moduleName, plural } from '../../lib/format';
import { CheckIcon, ChevronIcon, moduleIcon } from '../../lib/icons';
import { activityRoute, COURSES, courseRoute, gradesRoute } from '../../lib/routes';
import { plain } from '../../lib/text';
import { useApp, useRemote } from './context';
import { FileLink } from './Files';
import { Html } from './Html';
import { HomeFooter, HomeHeader, InnerHeader, Problem, Skeleton, Tab } from './parts';
import { Days } from './Tasks';

const useCourses = (skip?: boolean) => useRemote('courses', ({ call }) => fetchCourses(call), skip);

export function useCourseName(id: number): string {
  const known = useApp().tasks.find((task) => task.courseId === id)?.course;
  const { data } = useCourses(!!known);
  return known ?? data?.find((course) => course.id === id)?.name ?? 'Materia';
}

/* ---------- Lista de materias ---------- */

export function CoursesPage() {
  const { tasks, now } = useApp();
  const { data, error } = useCourses();
  const { upcoming } = agenda(tasks, now);
  const pending = (course: Course) => upcoming.filter((task) => task.courseId === course.id);
  const current = data?.filter((course) => !course.past || pending(course).length > 0) ?? [];
  const past = data?.filter((course) => !current.includes(course)) ?? [];
  const list = (courses: Course[]) => (
    <ul>
      {courses.map((course) => {
        const [next, ...rest] = pending(course);
        return (
          <li className="row" key={course.id}>
            <div>
              <a href={courseRoute(course.id)}>{course.name}</a>
              {next && (
                <p className={tone(next.dueAt, now) === 'soon' ? 'error' : 'muted'}>
                  {rest.length ? `${rest.length + 1} por entregar` : '1 por entregar'} · {rest.length ? 'la próxima' : 'vence'} el {dueDay(next.dueAt)}
                </p>
              )}
            </div>
            {course.grade && <span className="score" title="Nota acumulada según Moodle"><small>Nota </small>{course.grade}</span>}
          </li>
        );
      })}
    </ul>
  );
  return (
    <>
      <HomeHeader title="Materias">{data ? plural(current.length, 'en curso', 'en curso') : !error && 'Leyendo Moodle…'}</HomeHeader>
      <main tabIndex={-1} className="courses">
        <Problem error={error} />
        {!data && !error && <Skeleton />}
        {data?.length === 0 && <p className="blank muted">No estás en ninguna materia.</p>}
        {list(current)}
        {past.length > 0 && (
          <details open={!current.length}>
            <summary><ChevronIcon /><h2>Periodos anteriores</h2><span className="muted">{past.length}</span></summary>
            {list(past)}
          </details>
        )}
      </main>
      <HomeFooter />
    </>
  );
}

/* ---------- Una materia ---------- */

export function CoursePage({ course, view }: { course: number; view: 'course' | 'grades' }) {
  return (
    <>
      <InnerHeader title={useCourseName(course)} parent={COURSES}>
        <nav>
          <Tab href={courseRoute(course)} current={view === 'course'}>Contenido</Tab>
          <Tab href={gradesRoute(course)} current={view === 'grades'}>Calificaciones</Tab>
        </nav>
      </InnerHeader>
      <main tabIndex={-1}>{view === 'course' ? <Contents course={course} /> : <Grades course={course} />}</main>
    </>
  );
}

// Las secciones que se abrieron o cerraron a mano siguen igual al volver de una actividad.
const toggled = new Map<number, boolean>();
/** Con pocas actividades se ve todo; con muchas, primero el índice. */
const FEW = 12;

function Contents({ course }: { course: number }) {
  const { tasks, now } = useApp();
  const { data, error } = useRemote(`course-${course}`, ({ call }) => fetchSections(call, course));
  const { upcoming } = agenda(tasks.filter((task) => task.courseId === course), now);
  const few = (data ?? []).reduce((sum, section) => sum + section.items.length, 0) <= FEW;
  return (
    <>
      <Problem error={error} />
      {upcoming.length > 0 && (
        <section>
          <h2>Por entregar</h2>
          <Days tasks={upcoming} course={false} />
        </section>
      )}
      {!data && !error && <Skeleton />}
      {data?.length === 0 && <p className="blank muted">Esta materia todavía no tiene contenido.</p>}
      {data?.map((section) => <SectionView key={section.id} section={section} course={course} open={toggled.get(section.id) ?? few} />)}
    </>
  );
}

function SectionView({ section, course, open }: { section: Section; course: number; open: boolean }) {
  const count = section.items.filter((item) => item.module !== 'label').length;
  return (
    <details open={open} onToggle={(event) => toggled.set(section.id, event.currentTarget.open)}>
      <summary><ChevronIcon /><h2>{section.name}</h2>{count > 0 && <span className="muted">{count}</span>}</summary>
      {plain(section.text) && <Html html={section.text} course={course} />}
      <ul>
        {section.items.map((item, index) => (
          <ItemView key={item.id} item={item} course={course} heading={item.group !== (section.items[index - 1]?.group ?? '') ? item.group : ''} />
        ))}
      </ul>
    </details>
  );
}

function ItemView({ item, course, heading }: { item: Item; course: number; heading: string }) {
  const { now } = useApp();
  const Icon = moduleIcon(item.module);
  const title = heading && <h3>{heading}</h3>;
  const nested = item.group ? 'nested' : undefined;
  if (item.module === 'label') return <li className={nested}>{title}<Html html={item.text} course={course} /></li>;
  const { name, files, link, locked } = item;
  const [file] = files;
  const external = /^https?:/i.test(link);
  const direct = external || (item.module === 'resource' && files.length === 1);
  const about = locked
    || (external && new URL(link).hostname.replace(/^www\./, ''))
    || (direct && file && describeFile(file))
    || [moduleName(item.module), item.module === 'folder' && plural(files.length, 'archivo', 'archivos'), item.dueAt && `${item.dueAt < now ? 'venció' : 'vence'} el ${dueDay(item.dueAt)}`].filter(Boolean).join(' · ');
  return (
    <li className={nested}>
      {title}
      <div className={locked ? 'row locked' : 'row'}>
        <Icon />
        <div>
          {locked ? name
            : external ? <a href={link} target="_blank" rel="noreferrer">{name}</a>
            : direct && file ? <FileLink file={file}>{name}</FileLink>
            : <a href={activityRoute(item.url, course) ?? item.url}>{name}</a>}
          <p className="muted">{about}</p>
          {/* Lo que se abre directamente no tiene otra pantalla donde leer su descripción. */}
          {direct && plain(item.text) && <Html html={item.text} course={course} />}
        </div>
        {item.done && <span className="done" title="Completada"><CheckIcon /><span className="sr">Completada</span></span>}
      </div>
    </li>
  );
}

/* ---------- Calificaciones de una materia ---------- */

export const Score = ({ value, max }: { value: string; max: string }) => (
  <span className="score">{value || '–'}{max && <small> / {max}</small>}</span>
);

function Grades({ course }: { course: number }) {
  const { data, error } = useRemote(`grades-${course}`, ({ call, user }) => fetchGrades(call, user, course));
  const row = (grade: Grade, index: number) => (
    <li key={index}>
      <p>{grade.name}<Score {...grade} /></p>
      {plain(grade.text) && <Html html={grade.text} course={course} />}
    </li>
  );
  return (
    <>
      <Problem error={error} />
      {!data && !error && <Skeleton />}
      {data && !data.groups.length && <p className="blank muted">Esta materia todavía no tiene calificaciones.</p>}
      {data?.total?.value && <p className="total">Total<Score {...data.total} /></p>}
      {data?.groups.map((group, index) => (
        <section className="grades" key={index}>
          {group.name && <h2>{group.name}{group.total && <Score {...group.total} />}</h2>}
          <ul>{group.items.map(row)}</ul>
        </section>
      ))}
    </>
  );
}
