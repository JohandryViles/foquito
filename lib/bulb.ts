import { tone } from './agenda';
import { plural } from './format';
import type { Snapshot } from './types';

/** El foquito de la barra: apagado sin nada por entregar, prendido si lo hay y en rojo si algo vence en menos de un día. */
export type Bulb = 'off' | 'on' | 'urgent';

/** Prendido es también el ícono de la extensión. Los genera scripts/icons.mjs. */
export const bulbIcon = (bulb: Bulb, size: 16 | 32 | 48 | 96) => `/icon/${bulb === 'on' ? '' : `${bulb}-`}${size}.png`;

/** Lo que dice la barra: la luz, el contador y el texto al pasar el cursor. */
export function toolbar({ tasks, status }: Pick<Snapshot, 'tasks' | 'status'>, now: number) {
  const bulb: Bulb = tasks.some((task) => tone(task.dueAt, now) === 'soon') ? 'urgent' : tasks.length ? 'on' : 'off';
  const fresh = status === 'ok';
  // Apagado y sin nada más se lee como «no debes nada»: si no se pudo comprobar, hay que decirlo.
  const summary = tasks.length ? plural(tasks.length, 'pendiente', 'pendientes') : fresh ? 'nada por entregar' : 'no se pudo leer Moodle';
  return {
    bulb,
    title: `Foquito: ${summary}${bulb === 'urgent' ? ', algo vence en menos de 24 horas' : ''}${tasks.length && !fresh ? ', sin actualizar' : ''}`,
    badge: tasks.length ? String(tasks.length) : fresh ? '' : '!',
    color: !fresh ? '#5f6368' : bulb === 'urgent' ? '#b3261e' : '#1f5f8b',
  };
}
