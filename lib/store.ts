import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import type { Fired } from './reminders';
import type { Access, Message, Settings, Snapshot } from './types';
import { createKey, decrypt, encrypt, savedKey } from './vault';

export interface Stored {
  settings?: Settings;
  /** null si ese Moodle no da claves: entonces solo se leen los pendientes, con la sesión del navegador. */
  access?: Access | null;
  snapshot?: Snapshot;
  fired?: Fired;
}

/** Lo mismo que hay en `values`, con cada valor cambiado por otro. */
async function convert(values: object, change: (value: unknown) => Promise<unknown>): Promise<Record<string, unknown>> {
  return Object.fromEntries(await Promise.all(Object.entries(values).map(async ([name, value]) => [name, await change(value)])));
}

export async function read(): Promise<Stored> {
  const key = await savedKey();
  return key ? convert(await browser.storage.local.get(), (value) => decrypt(key, value)) : {};
}

/** Solo escribe el service worker, y de uno en uno: así nunca se crean dos claves. */
export async function write(values: Stored): Promise<void> {
  const key = (await savedKey()) ?? (await createKey());
  await browser.storage.local.set(await convert(values, (value) => encrypt(key, value)));
}

/** Todos los cambios pasan por el service worker, que los hace de uno en uno. */
export async function send(message: Message): Promise<void> {
  // El navegador puede apagar el service worker antes de que conteste.
  const reply = await browser.runtime.sendMessage(message).catch(() => null);
  if (!reply?.ok) throw new Error(reply?.error ?? 'La extensión no respondió.');
}

/** null mientras carga. */
export function useStored(): Stored | null {
  const [stored, setStored] = useState<Stored | null>(null);
  useEffect(() => {
    let latest = 0;
    const load = async () => {
      const turn = ++latest;
      const values = await read();
      // Descifrar no siempre tarda lo mismo: solo cuenta la última lectura.
      if (turn === latest) setStored(values);
    };
    void load();
    browser.storage.local.onChanged.addListener(load);
    return () => browser.storage.local.onChanged.removeListener(load);
  }, []);
  return stored;
}
