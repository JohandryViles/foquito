// Las normas de Chrome piden cifrar los datos que se guardan. El navegador usa la clave AES sin mostrársela a la extensión.
// No protege de quien copie los archivos del navegador, donde también está la clave.
const CIPHER = 'AES-GCM';
const IV_BYTES = 12;

const settle = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function keys<T>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const opening = indexedDB.open('foquito');
  opening.onupgradeneeded = () => opening.result.createObjectStore('keys');
  const database = await settle(opening);
  try {
    return await settle(use(database.transaction('keys', mode).objectStore('keys')));
  } finally {
    database.close();
  }
}

export const newKey = () => crypto.subtle.generateKey({ name: CIPHER, length: 256 }, false, ['encrypt', 'decrypt']);
export const savedKey = () => keys<CryptoKey | undefined>('readonly', (store) => store.get('data'));
export const destroyKey = () => keys('readwrite', (store) => store.clear());

export async function createKey(): Promise<CryptoKey> {
  const key = await newKey();
  await keys('readwrite', (store) => store.put(key, 'data'));
  return key;
}

export async function encrypt(key: CryptoKey, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const data = await crypto.subtle.encrypt({ name: CIPHER, iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  return btoa([...iv, ...new Uint8Array(data)].map((byte) => String.fromCharCode(byte)).join(''));
}

/** undefined si no se cifró con esta clave. */
export async function decrypt(key: CryptoKey, text: unknown): Promise<unknown> {
  try {
    const bytes = Uint8Array.from(atob(text as string), (char) => char.charCodeAt(0));
    const data = await crypto.subtle.decrypt({ name: CIPHER, iv: bytes.subarray(0, IV_BYTES) }, key, bytes.subarray(IV_BYTES));
    return JSON.parse(new TextDecoder().decode(data));
  } catch {
    return undefined;
  }
}
