import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { bulbIcon, toolbar } from '../lib/bulb';
import { dueDate, moduleName, remaining } from '../lib/format';
import { allowReading, checkSite, KeyRejectedError, MoodleError, requestAccess, SessionExpiredError, stopReading } from '../lib/moodle';
import { dueReminders, markPast, nextCheckAt, pruneFired } from '../lib/reminders';
import { activityRoute } from '../lib/routes';
import { read, write } from '../lib/store';
import { fetchTasks } from '../lib/tasks';
import { type Access, DEFAULT_BASE_URL, DEFAULT_REMINDERS, type Message, type Settings, type Snapshot, type Task } from '../lib/types';
import { originPattern } from '../lib/urls';
import { destroyKey } from '../lib/vault';

const SYNC = 'sync';
const REMINDER = 'reminder';
const LOGIN = 'login';
const SYNC_MINUTES = 30;

/** Chrome apaga la extensión a los 30 segundos de no usar sus funciones, y leer un Moodle lento puede tardar más. */
async function awake<T>(job: () => Promise<T>): Promise<T> {
  const timer = setInterval(() => void browser.runtime.getPlatformInfo(), 20_000);
  try {
    return await job();
  } finally {
    clearInterval(timer);
  }
}

// De uno en uno: dos lecturas a la vez podrían dar el mismo aviso dos veces o revivir datos borrados.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(() => awake(job));
  queue = result.catch(() => {});
  return result;
}

const notify = (id: string, text: { title: string; message: string; contextMessage?: string }) =>
  browser.notifications.create(id, { type: 'basic', iconUrl: browser.runtime.getURL('/icon/96.png'), ...text });

/** Lee los pendientes con la clave guardada. Si falta o Moodle ya no la acepta, pide otra con la sesión del navegador. */
async function load({ baseUrl }: Settings, access: Access | null | undefined, now: number): Promise<Task[]> {
  // El estudiante puede quitarle ese acceso desde el navegador. Sin esto parecería que no hay Internet.
  if (!(await browser.permissions.contains({ origins: [originPattern(baseUrl)] }))) {
    throw new MoodleError('El navegador no deja que Foquito lea tu Moodle. En los ajustes, pulsa «Volver a intentar» y acepta el permiso.');
  }
  if (access) {
    try {
      return await fetchTasks(baseUrl, access, now);
    } catch (error) {
      if (!(error instanceof KeyRejectedError)) throw error;
    }
  }
  const renewed = await requestAccess(baseUrl);
  await write({ access: renewed });
  return fetchTasks(baseUrl, renewed, now);
}

/** `starting` indica que el navegador se acaba de abrir. */
async function sync(starting = false): Promise<void> {
  const { settings, access, snapshot, fired = {} } = await read();
  if (!settings) return;
  // El navegador olvida el foquito al cerrarse: primero lo último que se supo, porque Moodle puede tardar.
  if (snapshot) await showBulb(snapshot);
  const now = Date.now();
  let next: Snapshot;
  try {
    next = { tasks: await load(settings, access, now), updatedAt: now, status: 'ok' };
  } catch (error) {
    next = {
      tasks: snapshot?.tasks ?? [],
      updatedAt: snapshot?.updatedAt ?? null,
      status: error instanceof SessionExpiredError ? 'expired' : 'error',
      error: error instanceof Error ? error.message : String(error),
    };
  }
  const first = next.status === 'ok' && !snapshot?.updatedAt;
  await write({ snapshot: next, ...(first ? { fired: markPast(next.tasks, settings.reminders, fired, now) } : {}) });
  // La clave dura semanas: cuando caduca hay que decirlo, o las tareas nuevas dejarían de avisar sin que nadie lo note.
  // Se repite solo al abrir el navegador, por si la primera vez pasó desapercibido.
  if (access && next.status === 'expired' && (starting || snapshot?.status !== 'expired')) {
    await notify(LOGIN, {
      title: 'Vuelve a entrar a Moodle',
      message: 'Hace falta una vez cada varias semanas para seguir recibiendo tus recordatorios. Pulsa aquí para entrar.',
    });
  }
  if (next.status === 'ok') await browser.notifications.clear(LOGIN);
  await remind();
}

/** Da los avisos que tocan, programa la siguiente lectura y actualiza el foquito. */
async function remind(): Promise<void> {
  const { settings, snapshot, fired = {} } = await read();
  if (!settings || !snapshot) return;
  const now = Date.now();
  const done = pruneFired(fired, now);
  for (const { task, keys } of dueReminders(snapshot.tasks, settings.reminders, fired, now)) {
    const left = remaining(task.dueAt, now);
    await notify(task.key, {
      title: `${left[0]!.toUpperCase()}${left.slice(1)}: ${task.title}`,
      message: [task.course || moduleName(task.module), `Vence ${dueDate(task.dueAt)}`].join('\n'),
      ...(snapshot.status === 'ok' ? {} : { contextMessage: 'No se pudo comprobar si ya la entregaste.' }),
    });
    for (const key of keys) done[key] = true;
  }
  await write({ fired: done });

  const at = nextCheckAt(snapshot.tasks, settings.reminders, now);
  if (at) await browser.alarms.create(REMINDER, { when: at });
  else await browser.alarms.clear(REMINDER);
  await showBulb(snapshot);
}

async function showBulb(snapshot: Pick<Snapshot, 'tasks' | 'status'>): Promise<void> {
  const { bulb, title, badge, color } = toolbar(snapshot, Date.now());
  // Si el dibujo fallara, la lectura y los avisos deben seguir.
  await browser.action.setIcon({ path: { 16: bulbIcon(bulb, 16), 32: bulbIcon(bulb, 32), 48: bulbIcon(bulb, 48) } }).catch(() => {});
  await browser.action.setTitle({ title });
  await browser.action.setBadgeText({ text: badge });
  await browser.action.setBadgeTextColor({ color: '#ffffff' });
  await browser.action.setBadgeBackgroundColor({ color });
}

async function ensureSyncAlarm(): Promise<void> {
  if (!(await browser.alarms.get(SYNC))) await browser.alarms.create(SYNC, { periodInMinutes: SYNC_MINUTES });
}

/** Abre Moodle para iniciar sesión y lo consulta poco después: hay que pedir la clave antes de que se cierre esa sesión. */
async function openLogin(): Promise<void> {
  const { settings } = await read();
  if (!settings) return;
  await browser.tabs.create({ url: `${settings.baseUrl}/my/` });
  for (const minutes of [1, 2, 4, 8]) await browser.alarms.create(`${LOGIN}-${minutes}`, { delayInMinutes: minutes });
}

/** El estudiante aceptó que la extensión use sus datos: a partir de aquí lee Moodle. */
async function configure(baseUrl: string): Promise<void> {
  const { settings } = await read();
  if (settings?.baseUrl !== baseUrl) {
    try {
      // Antes de soltar el anterior. Del de la ULEAM ya se sabe que es un Moodle.
      if (baseUrl !== DEFAULT_BASE_URL) await checkSite(baseUrl);
    } catch (error) {
      await dropPermission(baseUrl, settings?.baseUrl);
      throw error;
    }
    if (settings) {
      // La clave y los datos de un Moodle no sirven en otro, y no deben llegarle.
      await browser.storage.local.remove(['access', 'snapshot', 'fired']);
      await browser.storage.session.clear();
      await clearNotices();
      await dropPermission(settings.baseUrl, baseUrl);
    }
  }
  await write({ settings: { baseUrl, reminders: settings?.reminders ?? DEFAULT_REMINDERS } });
  await ensureSyncAlarm();
  await sync();
}

/** Renuncia al acceso a ese sitio. El de la ULEAM es fijo y el navegador no deja quitarlo. */
async function dropPermission(baseUrl: string, keep?: string): Promise<void> {
  const origin = originPattern(baseUrl);
  if (keep && originPattern(keep) === origin) return;
  await browser.permissions.remove({ origins: [origin] }).catch(() => {});
}

/** Quita los avisos que sigan a la vista. */
async function clearNotices(): Promise<void> {
  for (const key of Object.keys(await browser.notifications.getAll())) await browser.notifications.clear(key);
}

async function erase(): Promise<void> {
  allowReading();
  const { settings } = await read();
  await browser.storage.local.clear();
  await destroyKey();
  await browser.storage.session.clear();
  await browser.alarms.clearAll();
  await clearNotices();
  await showBulb({ tasks: [], status: 'ok' });
  // Sin conectar no se sabe si hay algo por entregar.
  await browser.action.setTitle({ title: 'Foquito' });
  if (settings) await dropPermission(settings.baseUrl);
}

async function handle(message: Exclude<Message, { type: 'login' }>): Promise<void> {
  switch (message.type) {
    case 'sync':
      return sync();
    case 'configure':
      return configure(message.baseUrl);
    case 'reminders': {
      const { settings, snapshot, fired = {} } = await read();
      if (!settings) return;
      const reminders = { ...settings.reminders, ...message.reminders };
      await write({ settings: { ...settings, reminders }, fired: markPast(snapshot?.tasks ?? [], reminders, fired, Date.now()) });
      return remind();
    }
    case 'erase':
      return erase();
  }
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    void enqueue(async () => {
      if ((await read()).settings) {
        await ensureSyncAlarm();
        await sync();
      } else if (reason === 'install') await browser.runtime.openOptionsPage();
    });
  });
  browser.runtime.onStartup.addListener(() => {
    void enqueue(async () => {
      if (!(await read()).settings) return;
      await ensureSyncAlarm();
      await sync(true);
    });
  });
  // También antes de un recordatorio se vuelve a leer Moodle: quizá ya se entregó o cambió la fecha.
  browser.alarms.onAlarm.addListener(() => void enqueue(() => sync()));
  browser.notifications.onClicked.addListener((key) => {
    void (async () => {
      const { access, snapshot } = await read();
      const task = snapshot?.tasks.find((item) => item.key === key);
      const route = access && task && activityRoute(task.url, task.courseId);
      const url = route ? browser.runtime.getURL('/popup.html') + route : task?.url;
      if (url) await browser.tabs.create({ url });
      else if (key === LOGIN) await openLogin();
      await browser.notifications.clear(key);
    })();
  });
  browser.runtime.onMessage.addListener((message: Message, _sender, respond) => {
    // Ni borrar ni abrir Moodle esperan a que termine una lectura en curso.
    if (message.type === 'erase') stopReading();
    (message.type === 'login' ? openLogin() : enqueue(() => handle(message))).then(
      () => respond({ ok: true }),
      (error) => respond({ ok: false, error: error instanceof Error ? error.message : String(error) }),
    );
    return true;
  });
});
