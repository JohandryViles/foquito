export const REMINDER_HOURS = [24, 6, 1] as const;
export type ReminderHours = (typeof REMINDER_HOURS)[number];

export const UNIT_HOURS = { minutes: 1 / 60, hours: 1, days: 24 } as const;
export type Unit = keyof typeof UNIT_HOURS;

/** El recordatorio que elige el estudiante. Conserva la unidad en que lo escribió. */
export interface CustomReminder {
  on: boolean;
  amount: number;
  unit: Unit;
}

export type Reminders = Record<ReminderHours, boolean> & { custom?: CustomReminder };

export interface Settings {
  baseUrl: string;
  reminders: Reminders;
}

/** Clave que Moodle da a su app para seguir conectada sin volver a iniciar sesión. */
export interface Access {
  token: string;
  userId: number;
}

export interface Task {
  /** Estable entre consultas: módulo, id de la actividad y tipo de fecha. */
  key: string;
  title: string;
  course: string;
  /** Falta en los eventos que no son de una materia. */
  courseId?: number;
  module: string;
  url: string;
  /** Milisegundos desde 1970. */
  dueAt: number;
}

export type SyncStatus = 'ok' | 'expired' | 'error';

export interface Snapshot {
  tasks: Task[];
  /** Última lectura correcta; null si todavía no hubo ninguna. */
  updatedAt: number | null;
  status: SyncStatus;
  error?: string;
}

export type Message =
  | { type: 'sync' }
  | { type: 'configure'; baseUrl: string }
  | { type: 'reminders'; reminders: Partial<Reminders> }
  | { type: 'login' }
  | { type: 'erase' };

/** El que viene puesto, y el único al que se tiene acceso al instalar (ver wxt.config.ts). */
export const DEFAULT_BASE_URL = 'https://aulavirtualmoodle.uleam.edu.ec';
export const DEFAULT_REMINDERS: Reminders = { 24: true, 6: true, 1: true };
export const DEFAULT_CUSTOM: CustomReminder = { on: false, amount: 3, unit: 'days' };
