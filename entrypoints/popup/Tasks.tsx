import { agenda, byDay, tone } from '../../lib/agenda';
import { dayMonth, dayName, dueClock, moduleName, plural, remaining } from '../../lib/format';
import { CheckIcon } from '../../lib/icons';
import { activityRoute } from '../../lib/routes';
import type { Task } from '../../lib/types';
import { useApp } from './context';
import { CalendarButton, HomeFooter, HomeHeader, Problem, Skeleton } from './parts';

export function TasksPage() {
  const { snapshot, tasks, now, failure } = useApp();
  const { upcoming, overdue } = agenda(tasks, now);
  const reading = !snapshot && !failure;
  return (
    <>
      <HomeHeader title="Pendientes">
        {reading && 'Leyendo Moodle…'}
        {tasks.length > 0 && (upcoming.length ? `${upcoming.length} por entregar` : 'Nada por entregar')}
        {overdue.length > 0 && ` · ${plural(overdue.length, 'vencida', 'vencidas')}`}
      </HomeHeader>
      <main tabIndex={-1}>
        <Problem />
        {reading && <Skeleton />}
        {!tasks.length && snapshot?.status === 'ok' && (
          <div className="blank">
            <CheckIcon />
            <h2>Todo al día</h2>
            <p className="muted">No tienes pendientes con fecha.</p>
          </div>
        )}
        {upcoming.length > 0 && (
          <section>
            <h2 className="sr">Por entregar</h2>
            <Days tasks={upcoming} />
          </section>
        )}
        {overdue.length > 0 && (
          <section>
            <h2 className="late">Vencidas, todavía abiertas</h2>
            <Days tasks={overdue} />
          </section>
        )}
      </main>
      <HomeFooter />
    </>
  );
}

/** Actividades agrupadas por día. Dentro de una materia sobra repetir su nombre. */
export function Days({ tasks, course = true }: { tasks: Task[]; course?: boolean }) {
  const { now } = useApp();
  return byDay(tasks).map((day) => (
    <div className="day" key={day.start}>
      <h3>{dayName(day.start, now)} <span>{dayMonth(day.start)}</span></h3>
      <ul>
        {day.tasks.map((task) => <Row key={task.key} task={task} course={course} />)}
      </ul>
    </div>
  ));
}

function Row({ task, course }: { task: Task; course: boolean }) {
  const { now, moodle } = useApp();
  const route = moodle && activityRoute(task.url, task.courseId);
  return (
    <li className="row">
      <div>
        <a {...(route ? { href: route } : { href: task.url, target: '_blank', rel: 'noreferrer' })}>{task.title}</a>
        <p className="muted">{[moduleName(task.module), course && task.course].filter(Boolean).join(' · ')}</p>
        <p className="when">
          <time dateTime={new Date(task.dueAt).toISOString()}>{dueClock(task.dueAt)}</time>
          <span className={tone(task.dueAt, now)}>{remaining(task.dueAt, now)}</span>
        </p>
      </div>
      {task.dueAt >= now && <CalendarButton task={task} />}
    </li>
  );
}
