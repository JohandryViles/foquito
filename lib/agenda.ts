import type { Task } from './types';

const DAY = 86_400_000;

/** Cuánto apremia: ya venció, vence en menos de un día o hay tiempo. */
export const tone = (dueAt: number, now: number) => (dueAt < now ? 'late' : dueAt - now < DAY ? 'soon' : '');

export interface Day {
  /** Medianoche, en hora local. */
  start: number;
  tasks: Task[];
}

/** Lo más cercano a ahora va primero: lo próximo a vencer y, en lo vencido, lo más reciente. */
export function agenda(tasks: Task[], now: number): { upcoming: Task[]; overdue: Task[] } {
  const distance = (task: Task) => Math.abs(task.dueAt - now);
  const sorted = [...tasks].sort((a, b) =>
    distance(a) - distance(b) || a.title.localeCompare(b.title, 'es', { numeric: true }));
  return {
    upcoming: sorted.filter((task) => task.dueAt >= now),
    overdue: sorted.filter((task) => task.dueAt < now),
  };
}

/** Agrupa por el último día para hacerlas, sin cambiar el orden. */
export function byDay(tasks: Task[]): Day[] {
  const days: Day[] = [];
  for (const task of tasks) {
    const start = new Date(task.dueAt - 1).setHours(0, 0, 0, 0);
    const last = days.at(-1);
    if (last?.start === start) last.tasks.push(task);
    else days.push({ start, tasks: [task] });
  }
  return days;
}
