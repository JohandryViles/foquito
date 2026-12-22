import { Component, type ReactNode, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { type Activity, fetchActivity } from '../../lib/courses';
import { ago, dateTime } from '../../lib/format';
import { eventLink } from '../../lib/google';
import { BackIcon, CalendarIcon, CoffeeIcon, GearIcon, RefreshIcon, TabIcon } from '../../lib/icons';
import { activityRoute, COURSES, parseRoute, TASKS } from '../../lib/routes';
import { send } from '../../lib/store';
import type { Task } from '../../lib/types';
import { PAYPAL } from '../../lib/urls';
import { useApp } from './context';

export const openOptions = () => void browser.runtime.openOptionsPage();

/** Cambia de sección sin añadir un paso a «Volver». */
export function Tab({ href, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return (
    <a href={href} aria-current={current ? 'page' : undefined} onClick={(event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      location.replace(href);
    }}>{children}</a>
  );
}

/** Cabecera de las dos pantallas principales. */
export function HomeHeader({ title, children }: { title: 'Pendientes' | 'Materias'; children: ReactNode }) {
  const { moodle, refresh, busy } = useApp();
  const label = busy ? 'Actualizando…' : 'Actualizar';
  useEffect(() => {
    document.title = title;
  }, [title]);
  return (
    <header>
      <div>
        <h1 className={moodle ? 'sr' : ''}>{title}</h1>
        {moodle && (
          <nav>
            <Tab href={TASKS} current={title === 'Pendientes'}>Pendientes</Tab>
            <Tab href={COURSES} current={title === 'Materias'}>Materias</Tab>
          </nav>
        )}
        <p className="muted" role="status">{children}</p>
      </div>
      <button className="icon refresh" onClick={refresh} disabled={busy} aria-label={label} title={label}><RefreshIcon /></button>
      <button className="icon" onClick={openOptions} aria-label="Ajustes" title="Ajustes"><GearIcon /></button>
    </header>
  );
}

/** Pie de las dos pantallas principales. No se queda fijo: el sitio es para las tareas. */
export function HomeFooter() {
  const { snapshot, now } = useApp();
  return (
    <footer className="end">
      {snapshot?.updatedAt ? <span className="muted" title={dateTime(snapshot.updatedAt)}>Actualizado {ago(snapshot.updatedAt, now)}</span> : <span />}
      <a className="button quiet" href={PAYPAL} target="_blank" rel="noreferrer" title="Se abre PayPal en otra pestaña"><CoffeeIcon />Invítame un café</a>
    </footer>
  );
}

/** Cabecera de una materia o una actividad. `parent` es adónde vuelve si se abrió directamente en una pestaña. */
export function InnerHeader({ title, parent, children }: { title: string; parent: string; children: ReactNode }) {
  useEffect(() => {
    document.title = title;
  }, [title]);
  const back = () => {
    if (history.length > 1) history.back();
    else location.hash = parent;
  };
  return (
    <header className="inner">
      <button className="icon" onClick={back} aria-label="Volver" title="Volver"><BackIcon /></button>
      <div>
        <h1 title={title}>{title}</h1>
        {children}
      </div>
      <a className="icon popup-only" href={location.hash} target="_blank" aria-label="Abrir en una pestaña" title="Abrir en una pestaña"><TabIcon /></a>
    </header>
  );
}

/** Lo que haya que saber de la conexión con Moodle. `error` es el fallo de la pantalla actual. */
export function Problem({ error = '' }: { error?: string }) {
  const { snapshot, moodle, failure } = useApp();
  if (snapshot?.status === 'expired') {
    return (
      <div className="notice" role="status">
        <p>
          {moodle ? 'Moodle pide que vuelvas a entrar. Solo hace falta una vez cada varias semanas.' : 'Tu sesión de Moodle está cerrada.'}
          {snapshot.updatedAt && ' Estos son los últimos datos guardados.'}
        </p>
        <button className="primary" onClick={() => void send({ type: 'login' })}>Entrar a Moodle</button>
      </div>
    );
  }
  const text = failure || (snapshot?.status === 'error' ? snapshot.error : '') || error;
  return text ? <p className="notice" role="status">{text}</p> : null;
}

/** Abre Google Calendar con la actividad ya escrita. `activity` evita volver a pedir el detalle. */
export function CalendarButton({ task, activity, text }: { task: Task; activity?: Activity; text?: string }) {
  const { moodle } = useApp();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    const route = parseRoute(activityRoute(task.url, task.courseId) ?? '');
    // Si el detalle falla o tarda, el evento sigue teniendo lo principal.
    const detail = activity ?? (moodle && route.view === 'activity' ? await Promise.race([
      fetchActivity(moodle.call, moodle.user, route.course, route.module, route.id).catch(() => undefined),
      new Promise<undefined>((done) => setTimeout(done, 4000)),
    ]) : undefined);
    await browser.tabs.create({ url: eventLink(task, detail) });
    setBusy(false);
  };
  return (
    <button className={text ? 'quiet' : 'icon'} onClick={open} disabled={busy} aria-busy={busy} title="Añadir a Google Calendar" aria-label={text ? undefined : `Añadir ${task.title} a Google Calendar`}>
      <CalendarIcon />{text}
    </button>
  );
}

export function Skeleton() {
  return (
    <div className="skeleton" aria-hidden="true">
      {[70, 45, 60].map((width) => <div key={width}><i /><i style={{ width: `${width}%` }} /><i /></div>)}
    </div>
  );
}

/** Un contenido raro de Moodle no debe dejar la ventana en blanco. */
export class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main>
        <div className="blank">
          <h2>No se pudo mostrar esta pantalla</h2>
          <p><a href={TASKS}>Volver a los pendientes</a></p>
        </div>
      </main>
    );
  }
}
