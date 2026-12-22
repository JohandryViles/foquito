import { useEffect, useMemo, useState } from 'react';
import { withKey } from '../../lib/moodle';
import { parseRoute, type Route } from '../../lib/routes';
import { send, useStored } from '../../lib/store';
import { ActivityPage } from './Activity';
import { AppContext, forget, useHash } from './context';
import { CoursePage, CoursesPage } from './Courses';
import { FilePage } from './Files';
import { openOptions, Safe } from './parts';
import { TasksPage } from './Tasks';

export default function App() {
  const stored = useStored();
  const hash = useHash();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [now, setNow] = useState(Date.now);
  const [version, setVersion] = useState(0);
  const { settings, access, snapshot } = stored ?? {};
  const configured = !!settings;

  const refresh = async () => {
    setBusy(true);
    setFailure('');
    try {
      await send({ type: 'sync' });
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      setBusy(false);
      setNow(Date.now());
    }
  };

  useEffect(() => {
    if (!configured) return;
    void refresh();
    // En una pestaña, al volver a ella: quizá pasaron horas o se acaba de iniciar sesión en Moodle.
    const onReturn = () => {
      if (document.visibilityState !== 'visible') return;
      setVersion((value) => value + 1);
      void refresh();
    };
    document.addEventListener('visibilitychange', onReturn);
    return () => document.removeEventListener('visibilitychange', onReturn);
  }, [configured]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const moodle = useMemo(
    () => (settings && access ? { baseUrl: settings.baseUrl, token: access.token, user: access.userId, call: withKey(settings.baseUrl, access.token) } : null),
    [settings?.baseUrl, access?.token, access?.userId],
  );

  if (!stored) return null;
  if (!settings) {
    return (
      <main>
        <div className="blank">
          <img src="/icon/96.png" alt="" />
          <h1>Foquito</h1>
          <p className="muted">Tus tareas de Moodle, a tiempo.</p>
          <button className="primary" onClick={openOptions}>Configurar</button>
        </div>
      </main>
    );
  }
  const update = () => {
    forget();
    setVersion((value) => value + 1);
    void refresh();
  };
  return (
    <AppContext value={{ settings, snapshot, tasks: snapshot?.tasks ?? [], now, busy, failure, refresh: update, version, moodle }}>
      <Safe key={hash}><Screen route={moodle ? parseRoute(hash) : { view: 'tasks' }} /></Safe>
    </AppContext>
  );
}

function Screen({ route }: { route: Route }) {
  switch (route.view) {
    case 'courses': return <CoursesPage />;
    case 'course':
    case 'grades': return <CoursePage course={route.course} view={route.view} />;
    case 'activity': return <ActivityPage {...route} />;
    case 'file': return <FilePage file={route.file} />;
    default: return <TasksPage />;
  }
}
