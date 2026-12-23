import { createContext, useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { browser } from 'wxt/browser';
import { type Call, KeyRejectedError } from '../../lib/moodle';
import { send } from '../../lib/store';
import type { Settings, Snapshot, Task } from '../../lib/types';

export interface Connection {
  baseUrl: string;
  token: string;
  user: number;
  call: Call;
}

export interface AppState {
  settings: Settings;
  snapshot?: Snapshot;
  tasks: Task[];
  now: number;
  busy: boolean;
  failure: string;
  refresh: () => void;
  /** Cambia al pulsar «Actualizar», para volver a pedir lo que esté en pantalla. */
  version: number;
  /** null si no hay clave de acceso: entonces solo está la lista y las actividades se abren en Moodle. */
  moodle: Connection | null;
}

export const AppContext = createContext<AppState | null>(null);
export const useApp = () => useContext(AppContext)!;
export const useMoodle = () => useApp().moodle!;

/* ---------- Lecturas de Moodle ---------- */

interface Entry {
  value: unknown;
  at: number;
}

const FRESH_MS = 60_000;
// En memoria para volver atrás sin esperas, y en storage.session para la próxima vez que se abra la ventana. Esa copia
// no llega al disco: desaparece al cerrar el navegador.
const seen = new Map<string, Entry>();
export const forget = () => seen.forEach((entry) => (entry.at = 0));

/** Muestra lo último que se leyó y, si tiene más de un minuto, lo vuelve a pedir. Con `skip` se conforma con lo que haya. */
export function useRemote<T>(name: string, load: (moodle: Connection) => Promise<T>, skip = false): { data?: T; error: string } {
  const { moodle, version } = useApp();
  // Lo de una cuenta nunca se muestra en otra.
  const key = `${moodle!.baseUrl} ${moodle!.user} ${name}`;
  const [data, setData] = useState(() => seen.get(key)?.value as T | undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    void (async () => {
      if (!seen.has(key)) {
        const entry = (await browser.storage.session.get(key))[key] as Entry | undefined;
        if (entry) seen.set(key, entry);
        if (entry && live) setData(entry.value as T);
      }
      if (skip || Date.now() - (seen.get(key)?.at ?? 0) < FRESH_MS) return;
      try {
        const entry = { value: await load(moodle!), at: Date.now() };
        seen.set(key, entry);
        // Quizá mientras tanto se borraron los datos o se eligió otro Moodle.
        if (!live) return;
        setData(entry.value);
        setError('');
        // Si no cabe, solo se pierde la copia.
        await browser.storage.session.set({ [key]: entry }).catch(() => {});
      } catch (failure) {
        if (live) setError((failure as Error).message);
        // El service worker pide otra clave si hay sesión; cuando cambia, este efecto se repite.
        if (failure instanceof KeyRejectedError) await send({ type: 'sync' }).catch(() => {});
      }
    })();
    return () => {
      live = false;
    };
  }, [key, moodle!.token, version]);
  return { data, error };
}

/* ---------- Navegación ---------- */

const onHashChange = (listener: () => void) => {
  addEventListener('hashchange', listener);
  return () => removeEventListener('hashchange', listener);
};

const positions = new Map<string, number>();

/** La pantalla actual. Al volver a una, la deja a la altura en que estaba. */
export function useHash(): string {
  const hash = useSyncExternalStore(onHashChange, () => location.hash);
  useEffect(() => {
    history.scrollRestoration = 'manual';
    const save = () => positions.set(location.hash, scrollY);
    addEventListener('scroll', save, { passive: true });
    return () => removeEventListener('scroll', save);
  }, []);
  useLayoutEffect(() => {
    scrollTo(0, positions.get(hash) ?? 0);
    // Para que un lector de pantalla siga en la pantalla nueva y no en un enlace que ya no existe.
    document.querySelector('main')?.focus({ preventScroll: true });
  }, [hash]);
  return hash;
}
