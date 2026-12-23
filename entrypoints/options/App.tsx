import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { browser } from 'wxt/browser';
import { type Bulb, bulbIcon } from '../../lib/bulb';
import { dateTime, plural } from '../../lib/format';
import { subscriptionLink } from '../../lib/google';
import { BreadIcon } from '../../lib/icons';
import { withKey } from '../../lib/moodle';
import { send, useStored } from '../../lib/store';
import { type Access, type CustomReminder, DEFAULT_BASE_URL, DEFAULT_CUSTOM, REMINDER_HOURS, type Reminders as Choices, type Settings, type Unit } from '../../lib/types';
import { normalizeBaseUrl, originPattern, PAYPAL, PRIVACY } from '../../lib/urls';

export default function App() {
  const stored = useStored();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [changing, setChanging] = useState(false);
  const { settings, access, snapshot } = stored ?? {};

  // Al volver de iniciar sesión en Moodle se conecta sin tener que pulsar nada.
  const waiting = snapshot?.status === 'expired';
  useEffect(() => {
    if (!waiting) return;
    const retry = () => document.visibilityState === 'visible' && void run(() => send({ type: 'sync' }));
    document.addEventListener('visibilitychange', retry);
    return () => document.removeEventListener('visibilitychange', retry);
  }, [waiting]);

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await job();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const connect = (baseUrl: string) => {
    // El navegador exige pedir el permiso dentro del clic, sin esperas antes. Si ya lo tiene, no pregunta.
    const permission = browser.permissions.request({ origins: [originPattern(baseUrl)] });
    void run(async () => {
      if (!(await permission)) throw new Error('Sin ese permiso la extensión no puede leer tus pendientes.');
      await send({ type: 'configure', baseUrl });
      setChanging(false);
    });
  };

  if (!stored) return null;
  const connected = settings && !changing;
  return (
    <main>
      <header>
        <img src="/icon/96.png" alt="" />
        <div>
          <h1>Foquito</h1>
          <p className="muted">Extensión no oficial: no la hace ni la respalda la ULEAM.</p>
        </div>
      </header>

      <Section title="Tu Moodle">
        {!connected && <Connect current={settings?.baseUrl} busy={busy} error={error} onConnect={connect} onError={setError} onCancel={() => { setError(''); setChanging(false); }} />}
        <div role="status">
          {connected && error && <p className="error">{error}</p>}
          {connected && !error && !busy && snapshot?.status === 'ok' && (
            <>
              <p className="ok"><strong>Conectado.</strong> {plural(snapshot.tasks.length, 'pendiente leído', 'pendientes leídos')} el {dateTime(snapshot.updatedAt!)}.</p>
              <p>{access
                ? 'No tendrás que volver a iniciar sesión durante semanas, aunque cierres la sesión en la página de Moodle.'
                : 'Este Moodle no permite que las aplicaciones sigan conectadas. Verás tus pendientes, pero tendrás que volver a entrar cuando se cierre la sesión, y las materias se abren en su página.'}</p>
            </>
          )}
          {connected && !error && !busy && snapshot && snapshot.status !== 'ok' && (
            <p className="notice">
              {snapshot.error}{' '}
              {snapshot.status === 'expired' && <><button className="link" onClick={() => void send({ type: 'login' })}>Entra a Moodle</button> y vuelve a esta pestaña.</>}
            </p>
          )}
        </div>
        {connected && (busy || snapshot?.status !== 'ok') && (
          <button disabled={busy} onClick={() => connect(settings.baseUrl)}>{busy ? 'Conectando…' : 'Volver a intentar'}</button>
        )}
        {connected && !busy && (
          <p className="muted">{new URL(settings.baseUrl).host} · <button className="link" onClick={() => setChanging(true)}>Usar otro Moodle</button></p>
        )}
      </Section>

      <Toolbar />

      {settings && <Reminders settings={settings} onError={setError} />}

      <Section title="Google Calendar">
        <p>Los recordatorios de la extensión solo aparecen con el navegador abierto. Google Calendar puede avisarte también en el teléfono.</p>
        {settings && access && <Subscribe baseUrl={settings.baseUrl} access={access} />}
        <p className="muted">Para añadir una sola actividad, pulsa su calendario en la lista de pendientes.</p>
      </Section>

      <Section title="Privacidad">
        <p>Tus pendientes y la clave de acceso que da Moodle, que no es tu contraseña, se guardan cifrados y solo en este navegador. En un equipo compartido, bórralos al terminar: esa clave sirve aunque cierres la sesión de Moodle. <a href={PRIVACY} target="_blank" rel="noreferrer">Política de privacidad</a></p>
        <button className="danger" disabled={busy || !settings} onClick={() => {
          if (confirm('Se borrarán los pendientes guardados, la clave de acceso y los ajustes, y la extensión dejará de leer tu Moodle. ¿Continuar?')) {
            void run(() => send({ type: 'erase' }));
          }
        }}>Borrar todos los datos</button>
      </Section>

      <Section title="Elaborado por">
        <p>Johandry Viles</p>
        <a className="button" href={PAYPAL} target="_blank" rel="noreferrer"><BreadIcon />Invítame un pan</a>
        <p className="muted">Se abre PayPal en otra pestaña. Das lo que te salga del corazón.</p>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

/** Las normas de Chrome piden explicar aquí qué datos se usan, antes de leer nada, y que el estudiante lo acepte. */
function Connect({ current, busy, error, onConnect, onError, onCancel }: { current?: string; busy: boolean; error: string; onConnect: (baseUrl: string) => void; onError: (text: string) => void; onCancel: () => void }) {
  const [address, setAddress] = useState(current ?? DEFAULT_BASE_URL);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const baseUrl = normalizeBaseUrl(address, import.meta.env.MODE === 'e2e');
    if (baseUrl) onConnect(baseUrl);
    else onError('Escribe una dirección válida que empiece con https://');
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor="address">Dirección de tu Moodle</label>
      <input id="address" value={address} onChange={(event) => setAddress(event.target.value)} spellCheck={false} autoComplete="url" />
      <div role="status">{error && <p className="error">{error}</p>}</div>
      <p className="muted">{address === DEFAULT_BASE_URL ? 'Es la de la ULEAM. Si estudias en otro lugar, escribe la de tu Moodle.' : `La de la ULEAM es ${new URL(DEFAULT_BASE_URL).host}.`}</p>
      <p>De ahí Foquito lee estos datos tuyos:</p>
      <ul className="uses">
        <li><strong>Tus tareas, materias, entregas, foros, comentarios y calificaciones</strong><br /><span className="muted">Para mostrártelos y avisarte antes de que venza algo. En los foros sale el nombre de quien escribe.</span></li>
        <li><strong>Tu número de usuario y la clave que Moodle da a su app</strong><br /><span className="muted">Para seguir conectado sin pedirte que entres a cada rato. Tu contraseña nunca pasa por la extensión.</span></li>
      </ul>
      <p>Los pendientes y la clave se guardan cifrados en este navegador; lo demás queda en su memoria hasta que lo cierras. Todo viaja solo entre el navegador y tu Moodle, salvo lo que tú mandes a Google Calendar, y puedes borrarlo cuando quieras. <a href={PRIVACY} target="_blank" rel="noreferrer">Política de privacidad</a></p>
      <button className="primary" disabled={busy}>{busy ? 'Conectando…' : 'Aceptar y conectar'}</button>{' '}
      {current && !busy && <button type="button" className="quiet" onClick={onCancel}>Cancelar</button>}
    </form>
  );
}

const BULBS: [Bulb, string, string][] = [
  ['off', 'Apagado', 'Nada por entregar'],
  ['on', 'Prendido', 'Tienes algo por entregar'],
  ['urgent', 'En rojo', 'Algo vence en menos de 24 horas'],
];

/** Qué dice el foquito de la barra. Los navegadores esconden las extensiones hasta que se fijan, y así no se vería. */
function Toolbar() {
  const [pinned, setPinned] = useState(true);
  useEffect(() => {
    const check = () => void browser.action.getUserSettings().then(({ isOnToolbar }) => setPinned(isOnToolbar));
    check();
    // Existe desde Chrome 130. Antes, el aviso se va al volver a abrir los ajustes.
    browser.action.onUserSettingsChanged?.addListener(check);
    return () => browser.action.onUserSettingsChanged?.removeListener(check);
  }, []);
  return (
    <Section title="El foco de la barra">
      {!pinned && <p className="notice">Tu navegador tiene escondido a Foquito. Para ver el foco, abre el menú de extensiones (la pieza de rompecabezas) y fíjalo en la barra.</p>}
      <ul className="bulbs">
        {BULBS.map(([state, name, meaning]) => (
          <li key={state}><img src={bulbIcon(state, 96)} alt="" /><p><strong>{name}</strong><br /><span className="muted">{meaning}</span></p></li>
        ))}
      </ul>
      <p className="muted">El número son tus pendientes. Un «!» avisa que no se pudo leer Moodle.</p>
    </Section>
  );
}

function Reminders({ settings, onError }: { settings: Settings; onError: (text: string) => void }) {
  // Estado propio: guardar puede esperar a que termine una lectura de Moodle, y el interruptor debe responder ya.
  const [reminders, setReminders] = useState(settings.reminders);
  // Solo se manda lo que cambia: los ajustes pueden estar abiertos en dos pestañas.
  const save = async (change: Partial<Choices>) => {
    setReminders({ ...reminders, ...change });
    try {
      await send({ type: 'reminders', reminders: change });
    } catch (error) {
      setReminders(settings.reminders);
      onError((error as Error).message);
    }
  };
  return (
    <Section title="Recordatorios">
      <fieldset>
        <legend>Avisar antes de que venza</legend>
        {REMINDER_HOURS.map((hours) => (
          <label key={hours}>
            {plural(hours, 'hora', 'horas')} antes
            <input type="checkbox" role="switch" checked={reminders[hours]} onChange={() => void save({ [hours]: !reminders[hours] })} />
          </label>
        ))}
        <Custom value={reminders.custom ?? DEFAULT_CUSTOM} onChange={(custom) => void save({ custom })} />
      </fieldset>
    </Section>
  );
}

const UNITS: Record<Unit, string> = { minutes: 'minutos', hours: 'horas', days: 'días' };

function Custom({ value, onChange }: { value: CustomReminder; onChange: (value: CustomReminder) => void }) {
  // Lo que se está escribiendo puede no ser válido todavía.
  const [amount, setAmount] = useState(String(value.amount));
  const write = (text: string) => {
    setAmount(text);
    if (/^[1-9]\d{0,2}$/.test(text)) onChange({ ...value, amount: Number(text) });
  };
  return (
    <div className="custom">
      <label htmlFor="custom">Personalizado</label>
      {value.on && (
        <span>
          <input type="number" min={1} max={999} aria-label="Cantidad" value={amount} onChange={(event) => write(event.target.value)} onBlur={() => setAmount(String(value.amount))} />
          <select aria-label="Unidad" value={value.unit} onChange={(event) => onChange({ ...value, unit: event.target.value as Unit })}>
            {Object.entries(UNITS).map(([unit, name]) => <option key={unit} value={unit}>{name}</option>)}
          </select>
          antes
        </span>
      )}
      <input id="custom" type="checkbox" role="switch" checked={value.on} onChange={() => onChange({ ...value, on: !value.on })} />
    </div>
  );
}

/** Todas las fechas de Moodle de una vez. Se hace una sola vez: después Google las mantiene al día. */
function Subscribe({ baseUrl, access }: { baseUrl: string; access: Access }) {
  const [error, setError] = useState('');
  const subscribe = async () => {
    setError('');
    try {
      await browser.tabs.create({ url: await subscriptionLink(withKey(baseUrl, access.token), baseUrl, access) });
    } catch (failure) {
      setError((failure as Error).message);
    }
  };
  return (
    <>
      <button onClick={() => void subscribe()}>Añadir todo a Google Calendar</button>
      {error && <p className="error" role="status">{error}</p>}
      <p className="muted">Google te pedirá aceptarlo con un clic y recibirá una dirección privada que solo permite leer tu calendario de Moodle. Entran las fechas de todas tus materias, las clases con registro de asistencia y lo que tú hayas anotado en ese calendario. Los cambios llegan solos en uno o dos días. Para que te avise, activa las notificaciones de ese calendario en Google.</p>
    </>
  );
}
