import { type ReactNode, useState } from 'react';
import { tone } from '../../lib/agenda';
import { type Activity, fetchActivity, fetchChapter, fetchReplies, type Post, type Work } from '../../lib/courses';
import { ago, dateTime, dueDate, moduleName, plural, remaining } from '../../lib/format';
import { ChevronIcon } from '../../lib/icons';
import { activityRoute, courseRoute } from '../../lib/routes';
import { plain } from '../../lib/text';
import { useApp, useMoodle, useRemote } from './context';
import { Score, useCourseName } from './Courses';
import { Files } from './Files';
import { Html } from './Html';
import { CalendarButton, InnerHeader, Problem, Skeleton } from './parts';

export function ActivityPage({ course, module, id }: { course: number; module: string; id: number }) {
  const { tasks, now } = useApp();
  const { baseUrl } = useMoodle();
  const { data, error } = useRemote(`activity-${id}`, ({ call, user }) => fetchActivity(call, user, course, module, id));
  // Lo que ya se sabe por la lista de pendientes se muestra sin esperar.
  const task = tasks.find((item) => activityRoute(item.url, item.courseId) === `#/actividad/${course}/${module}/${id}`);
  const toDo = module === 'assign' && (data ? !!data.work?.open && isPending(data.work) : !!task);
  return (
    <>
      <InnerHeader title={useCourseName(course)} parent={courseRoute(course)}>
        <p className="muted">{moduleName(module)}</p>
      </InnerHeader>
      <main tabIndex={-1} className="activity">
        <Problem error={error} />
        <h2>{data?.name ?? task?.title}</h2>
        {data ? <Details activity={data} course={course} module={module} now={now} /> : !error && <Skeleton />}
      </main>
      <footer>
        {task && task.dueAt >= now
          ? <CalendarButton task={task} activity={data} text="Añadir a Google Calendar" />
          : <span />}
        <a className={toDo ? 'button primary' : 'button'} href={data?.link || `${baseUrl}/mod/${module}/view.php?id=${id}`} target="_blank" rel="noreferrer">
          {toDo ? 'Entregar en Moodle' : data?.link ? 'Abrir enlace' : 'Abrir en Moodle'}
        </a>
      </footer>
    </>
  );
}

const isPending = ({ state }: Work) => state === 'new' || state === 'draft';
const STATES: Record<Work['state'], string> = { new: 'Sin entregar', draft: 'Borrador sin enviar', submitted: 'Entregada', graded: 'Calificada' };
const EMPTY: Record<string, string> = { assign: 'No tiene instrucciones.', forum: 'Todavía no hay publicaciones.' };
/** Con más conversaciones, un foro se ve primero como una lista de títulos. */
const MANY_POSTS = 5;

function Details({ activity, course, module, now }: { activity: Activity; course: number; module: string; now: number }) {
  const { dueAt, facts, work, review, posts, morePosts, chapters } = activity;
  const late = !!dueAt && dueAt < now;
  const nothing = !plain(activity.text) && !/<(?:img|iframe|video|audio)/i.test(activity.text) && !activity.files.length && !posts.length && !chapters.length;
  return (
    <>
      <dl>
        {work && (
          <Fact label="Estado">
            <span className={`state ${work.state}`}>{STATES[work.state]}</span>
            {work.at && <span className="muted">{dateTime(work.at)}</span>}
            {isPending(work) && (!work.open || late) && <span className="muted">{work.open ? 'todavía puedes entregar' : 'no admite entregas ahora'}</span>}
          </Fact>
        )}
        {dueAt && (
          <Fact label={late ? 'Venció' : 'Vence'}>
            {dueDate(dueAt)}
            {(work ? isPending(work) : !review?.value) && <span className={tone(dueAt, now)}>{late ? ago(dueAt, now) : remaining(dueAt, now)}</span>}
          </Fact>
        )}
        {facts.map(({ label, value }) => <Fact key={label} label={label}>{value}</Fact>)}
        {(review?.value || work?.state === 'submitted') && (
          <Fact label="Calificación">{review?.value ? <Score {...review} /> : <span className="muted">Sin calificar todavía</span>}</Fact>
        )}
      </dl>
      {!nothing && <Html html={activity.text} course={course} />}
      {nothing && !review?.value && <p className="muted">{EMPTY[module] ?? 'Esta actividad se hace en la página de Moodle.'}</p>}
      {activity.files.length > 0 && <Files files={activity.files} />}
      {review && (plain(review.text) || review.files.length > 0) && (
        <Part title="Comentarios del docente" text={review.text} files={review.files} course={course} />
      )}
      {work && (plain(work.text) || work.files.length > 0) && (
        <Part title={work.state === 'draft' ? 'Tu borrador' : 'Lo que entregaste'} text={work.text} files={work.files} course={course} />
      )}
      {chapters.map(({ title, url }) => (
        <Fold key={url} title={title} open={chapters.length === 1}><Chapter url={url} course={course} /></Fold>
      ))}
      {posts.map((post, index) => (posts.length > MANY_POSTS
        ? <Fold key={post.id} title={post.title} note={signature(post)} open={index === 0}><article className="thread"><Body post={post} course={course} /></article></Fold>
        : <Message key={post.id} post={post} course={course} />))}
      {morePosts > 0 && <p className="more muted">Hay {plural(morePosts, 'conversación más', 'conversaciones más')} en Moodle.</p>}
    </>
  );
}

/** Lo que hay dentro se lee de Moodle al abrirlo. */
function Fold({ title, note, open = false, children }: { title: string; note?: string; open?: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(open);
  return (
    <details open={open} onToggle={(event) => setShown(event.currentTarget.open)}>
      <summary><ChevronIcon /><h3>{title}{note && <small>{note}</small>}</h3></summary>
      {shown && children}
    </details>
  );
}

function Chapter({ url, course }: { url: string; course: number }) {
  const { data, error } = useRemote(`chapter-${url}`, ({ baseUrl, token }) => fetchChapter(baseUrl, token, url));
  return data === undefined ? <Waiting error={error} /> : <Html html={data} course={course} base={url} />;
}

function Replies({ discussion, course }: { discussion: number; course: number }) {
  const { data, error } = useRemote(`replies-${discussion}`, ({ call, user }) => fetchReplies(call, user, discussion));
  return data ? data.map((post) => <Message key={post.id} post={post} course={course} />) : <Waiting error={error} />;
}

const Waiting = ({ error }: { error: string }) => <p className="muted" role="status">{error || 'Leyendo Moodle…'}</p>;

const signature = (post: Post) => [post.author, dateTime(post.at)].filter(Boolean).join(' · ');

const Message = ({ post, course }: { post: Post; course: number }) => (
  <article>
    {post.title && <h3>{post.title}</h3>}
    <p className="muted">{signature(post)}</p>
    <Body post={post} course={course} />
  </article>
);

const Body = ({ post, course }: { post: Post; course: number }) => (
  <>
    <Html html={post.text} course={course} />
    {post.files.length > 0 && <Files files={post.files} />}
    {post.replies > 0 && <Fold title={plural(post.replies, 'respuesta', 'respuestas')}><Replies discussion={post.id} course={course} /></Fold>}
  </>
);

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </>
);

function Part({ title, text, files, course }: { title: string; text: string; files: Activity['files']; course: number }) {
  return (
    <section>
      <h3>{title}</h3>
      {plain(text) && <Html html={text} course={course} />}
      {files.length > 0 && <Files files={files} />}
    </section>
  );
}
