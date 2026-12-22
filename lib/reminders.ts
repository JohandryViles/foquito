import { REMINDER_HOURS, type Reminders, type Task, UNIT_HOURS } from './types';

const HOUR = 3_600_000;

/** Avisos ya dados. Incluye el vencimiento: si la fecha cambia, el aviso vuelve a contar. */
export type Fired = Record<string, true>;

const firedKey = (task: Task, hours: number) => `${task.key}|${task.dueAt}|${hours}`;

export interface DueReminder {
  task: Task;
  keys: string[];
}

/** Con cuántas horas de antelación avisar. La personalizada puede coincidir con una de las fijas. */
function leads({ custom, ...fixed }: Reminders): number[] {
  const own = custom?.on ? [custom.amount * UNIT_HOURS[custom.unit]] : [];
  return [...new Set([...REMINDER_HOURS.filter((hours) => fixed[hours]), ...own])];
}

const before = (task: Task, hours: number) => task.dueAt - Math.round(hours * HOUR);

function pairs(tasks: Task[], reminders: Reminders) {
  return tasks.flatMap((task) => leads(reminders).map((hours) => ({ task, key: firedKey(task, hours), at: before(task, hours) })));
}

/** Avisos que tocan ahora: uno por tarea aunque se hayan pasado varios con el navegador cerrado. */
export function dueReminders(tasks: Task[], reminders: Reminders, fired: Fired, now: number): DueReminder[] {
  const result = new Map<string, DueReminder>();
  for (const { task, key, at } of pairs(tasks, reminders)) {
    if (at > now || task.dueAt <= now || fired[key]) continue;
    const entry = result.get(task.key) ?? { task, keys: [] };
    entry.keys.push(key);
    result.set(task.key, entry);
  }
  return [...result.values()];
}

/** Cuándo volver a mirar: para el siguiente aviso o porque cambia el foquito, un día antes de vencer algo y al vencer. */
export function nextCheckAt(tasks: Task[], reminders: Reminders, now: number): number | null {
  const times = tasks.flatMap((task) => [...leads(reminders), 24, 0].map((hours) => before(task, hours))).filter((at) => at > now);
  return times.length ? Math.min(...times) : null;
}

/** Marca como dados los que ya pasaron, para no avisar de golpe al configurar. */
export function markPast(tasks: Task[], reminders: Reminders, fired: Fired, now: number): Fired {
  const next = { ...fired };
  for (const { key, at } of pairs(tasks, reminders)) if (at <= now) next[key] = true;
  return next;
}

/** Olvida los avisos de lo que ya venció. */
export function pruneFired(fired: Fired, now: number): Fired {
  return Object.fromEntries(Object.entries(fired).filter(([key]) => Number(key.split('|').at(-2)) > now));
}
