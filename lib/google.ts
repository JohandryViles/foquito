import type { Activity } from './courses';
import { dueDate, moduleName } from './format';
import type { Call } from './moodle';
import { paragraphs } from './text';
import type { Access, Task } from './types';

const CALENDAR = 'https://calendar.google.com/calendar/render';
const HALF_HOUR = 1_800_000;
/** Las direcciones muy largas se rechazan. */
const MAX_TEXT = 1200;

const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, '');
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const shorten = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT).trimEnd()}…` : text);

/** Google Calendar con el evento ya escrito: solo queda guardarlo o descartarlo. */
export function eventLink(task: Task, activity?: Activity): string {
  const blocks = [
    [
      [moduleName(task.module), task.course].filter(Boolean).join(' · '),
      `Vence: ${dueDate(task.dueAt)}`,
      ...(activity?.facts ?? []).map(({ label, value }) => `${label}: ${value}`),
      activity?.files.length ? `Archivos: ${activity.files.map((file) => file.name).join(', ')}` : '',
    ].filter(Boolean).join('\n'),
    shorten(paragraphs(activity?.text ?? '').join('\n')),
  ].filter(Boolean).map((block) => escape(block).replace(/\n/g, '<br>'));
  return `${CALENDAR}?${new URLSearchParams({
    action: 'TEMPLATE',
    text: `Vence: ${task.title}`,
    // Termina cuando vence: así queda en el día correcto aunque sea a medianoche.
    dates: `${stamp(task.dueAt - HALF_HOUR)}/${stamp(task.dueAt)}`,
    details: [...blocks, `<a href="${escape(task.url)}">Abrir en Moodle</a>`].join('<br><br>'),
    crm: 'AVAILABLE',
  })}`;
}

/** Suscribe Google al calendario que publica Moodle: entran todas las fechas de una vez y Google las mantiene al día. */
export async function subscriptionLink(call: Call, baseUrl: string, { userId }: Access): Promise<string> {
  const { token } = await call('core_calendar_get_calendar_export_token');
  const query = new URLSearchParams({ userid: String(userId), authtoken: token, preset_what: 'all', preset_time: 'recentupcoming' });
  // Google reconoce una suscripción por el «webcal:» del principio.
  const feed = `${baseUrl}/calendar/export_execute.php?${query}`.replace(/^https?:/, 'webcal:');
  return `${CALENDAR}?${new URLSearchParams({ cid: feed })}`;
}
