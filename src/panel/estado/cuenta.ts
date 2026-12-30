// =============================================================================
// panel/estado/cuenta.ts — La cuenta: entrar con correo y contraseña y tener el mismo panel en todas partes
//
// Supabase Auth guarda la contraseña y la sesión; supabase/cuentas.sql, una fila por persona con todo el
// estado del panel. Sin cuenta el panel funciona como siempre (todo en este navegador).
//
//   cambia algo → (2,5 s) → guardar_cuenta ──aviso Realtime──► los otros paneles leen y unen (fusionar.ts)
//
// De este navegador NO sale la clave de Euler Stream: con una cuenta autorizada no hace falta, porque se
// activan solos los permisos temporales (acceso.ts). Las fotos ya subidas viajan solo con su id.
//
// CLAVE_CUENTA recuerda de quién es lo que hay en este navegador y la última versión que se compartió
// (`base`): con ella se sabe qué cambió aquí y qué cambió en otro ordenador.
//
// Al entrar por primera vez en un navegador que ya tenía datos distintos a los de la cuenta, la persona
// elige con cuáles se queda. Los otros se apartan en CLAVE_ANTES (se deshace en Ajustes → Copia de seguridad).
//
// Secciones: 1. Estado · 2. Lo guardado en este navegador · 3. Qué se comparte · 4. Guardar y traer
//            5. Abrir la cuenta · 6. Entrar, crear, recuperar y salir · 7. Arranque
// =============================================================================

import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { cargarFotos } from '../../nucleo/fotos';
import { nubeActiva, SUPABASE_CLAVE, SUPABASE_URL } from '../../nucleo/nube';
import { pedirPermiso } from '../../nucleo/permiso';
import type { EstadoPanel } from '../../tipos/panel';
import { ID_REGISTRO, type Bailarina } from '../datos/bailarinas';
import { asegurarSecreto, cambiarConexion, estadoInicial, obtener, reemplazar, usarAlmacen } from './almacen';
import { CLAVE_ANTES } from './copia';
import { fusionar, iguales } from './fusionar';
import * as sincronizar from './sincronizar';

export const CLAVE_CUENTA = 'live-tools:cuenta';
export const CLAVE_SESION = 'live-tools:sesion';
export const CLAVE_SIN_CUENTA = 'live-tools:sin-cuenta';
const RETRASO_MS = 2500;
/** Los regalos del LIVE llegan sin parar: si solo cambió su catálogo, se guarda con calma. */
const RETRASO_REGALOS_MS = 60000;
const REINTENTO_INICIAL_MS = 5000;
const REINTENTO_MAXIMO_MS = 60000;
const FOTOS_POR_PETICION = 24;
const LARGO_MINIMO = 8;


// -----------------------------------------------------------------------------
// 1. Estado
// -----------------------------------------------------------------------------

export interface EstadoCuenta {
  /** fuera = sin sesión · abriendo = leyendo la cuenta · elegir = hay que decidir qué datos quedan · dentro. */
  fase: 'fuera' | 'abriendo' | 'elegir' | 'dentro';
  correo: string;
  guardado: 'ok' | 'guardando' | 'error';
  /** Qué falló, o ''. */
  mensaje: string;
  /** ¿Puede usar la clave de Euler del proyecto? */
  autorizada: boolean;
  /** Llegó desde el correo de «Olvidé mi contraseña»: hay que pedirle una nueva. */
  recuperando: boolean;
  /** Eligió usar el panel sin cuenta en este navegador. */
  sinCuenta: boolean;
  /** Los datos de la cuenta, mientras se elige. */
  deLaCuenta: EstadoPanel | null;
}

let estado: EstadoCuenta = {
  fase: 'fuera', correo: '', guardado: 'ok', mensaje: '', autorizada: false, recuperando: false, sinCuenta: false, deLaCuenta: null,
};
const oyentes = new Set<() => void>();

function publicar(cambios: Partial<EstadoCuenta>): void {
  estado = { ...estado, ...cambios };
  oyentes.forEach((fn) => fn());
}

export const estadoCuenta = (): EstadoCuenta => estado;
export const useCuenta = (): EstadoCuenta => useSyncExternalStore(
  (fn) => { oyentes.add(fn); return () => { oyentes.delete(fn); }; }, estadoCuenta, estadoCuenta,
);


// -----------------------------------------------------------------------------
// 2. Lo guardado en este navegador
// -----------------------------------------------------------------------------

type Compartido = Record<string, unknown>;

interface Marca {
  uid: string;
  version: number;
  base: Compartido | null;
}

function leerTexto(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function leerMarca(texto = leerTexto(CLAVE_CUENTA)): Marca | null {
  try {
    const m = JSON.parse(texto || 'null') as Marca | null;
    return m?.uid ? m : null;
  } catch {
    return null;
  }
}

function guardarMarca(marca: Marca): void {
  try {
    localStorage.setItem(CLAVE_CUENTA, JSON.stringify(marca));
  } catch {
    // Sin espacio para la base: se recuerda al menos de quién es (al unir, ganará la cuenta).
    try { localStorage.setItem(CLAVE_CUENTA, JSON.stringify({ ...marca, base: null })); } catch { /* bloqueado */ }
  }
}


// -----------------------------------------------------------------------------
// 3. Qué se comparte
// -----------------------------------------------------------------------------

const bailarinasDe = (datos: Compartido): Bailarina[] => {
  const lista = (datos.widgets as EstadoPanel['widgets'] | undefined)?.[ID_REGISTRO]?.bailarinas;
  return Array.isArray(lista) ? lista as Bailarina[] : [];
};

/** El estado tal como va a la cuenta: sin la clave de Euler y sin las fotos que ya están en Supabase. */
export function paraCuenta(panel: EstadoPanel): Compartido {
  const datos = JSON.parse(JSON.stringify(panel)) as Compartido;
  delete (datos.conexion as Partial<EstadoPanel['conexion']>).clave;
  for (const b of bailarinasDe(datos)) if (b.fotoId && b.fotoSubida) b.foto = '';
  return datos;
}

/** Al revés: completa lo que vino de la cuenta con la clave de este navegador y las fotos. */
export function desdeCuenta(datos: Compartido, clave: string, fotos: Readonly<Record<string, string>>): EstadoPanel {
  const panel = { ...estadoInicial(), ...structuredClone(datos) } as EstadoPanel;
  panel.conexion = { ...panel.conexion, clave };
  for (const b of bailarinasDe(panel as unknown as Compartido)) if (b.fotoId && !b.foto) b.foto = fotos[b.fotoId] || '';
  return panel;
}

/** Las fotos de estas bailarinas: las que ya tiene este panel y, las demás, de Supabase. */
async function fotosDe(datos: Compartido): Promise<Record<string, string>> {
  const fotos: Record<string, string> = {};
  for (const b of bailarinasDe(obtener() as unknown as Compartido)) if (b.fotoId && b.foto) fotos[b.fotoId] = b.foto;
  const faltan = bailarinasDe(datos).map((b) => (b.foto ? '' : b.fotoId)).filter((id) => id && !fotos[id]);
  for (let i = 0; i < faltan.length; i += FOTOS_POR_PETICION) {
    Object.assign(fotos, await cargarFotos(faltan.slice(i, i + FOTOS_POR_PETICION)));
  }
  return fotos;
}

/** ¿Hay algo que valga la pena conservar? (abrir el panel ya crea ajustes e identificadores vacíos). */
export const tieneDatos = (p: EstadoPanel): boolean => Boolean(p.conexion?.usuario || p.conexion?.clave
  || bailarinasDe(p as unknown as Compartido).length || Object.keys(p.regalos || {}).length);


// -----------------------------------------------------------------------------
// 4. Guardar y traer
// -----------------------------------------------------------------------------

interface Fila { datos: Compartido; version: number; canal: string; autorizada: boolean }
type Guardada = { ok: false } | ({ ok: true } & Omit<Fila, 'datos'>);

let cliente: SupabaseClient | null = null;
let uid = '';
let cola: Promise<unknown> = Promise.resolve();
let espera: ReturnType<typeof setTimeout> | undefined;
let venceEn = Infinity;
let reintento = REINTENTO_INICIAL_MS;
let dejarDeEscuchar = (): void => {};

async function conectarCliente(): Promise<SupabaseClient> {
  if (!cliente) {
    const { createClient } = await import('@supabase/supabase-js');
    cliente ??= createClient(SUPABASE_URL, SUPABASE_CLAVE, { auth: { storageKey: CLAVE_SESION, persistSession: true } });
  }
  return cliente;
}

async function llamar<T>(funcion: string, datos?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (await conectarCliente()).rpc(funcion, datos);
  if (error) {
    throw new Error(error.code === 'PGRST202' ? 'Falta ejecutar supabase/cuentas.sql en Supabase.' : error.message);
  }
  return data as T;
}

/** De a una operación, también entre pestañas de este navegador. */
function enOrden<T>(tarea: () => Promise<T>): Promise<T> {
  const conCandado = (): Promise<T> => (navigator.locks ? navigator.locks.request(CLAVE_CUENTA, tarea) as Promise<T> : tarea());
  const turno = cola.then(conCandado);
  cola = turno.catch(() => {});
  return turno;
}

/** Une lo que hay en la cuenta con lo de este panel (lo que cambió aquí se conserva). */
async function unir(fila: Fila): Promise<void> {
  const fotos = await fotosDe(fila.datos);
  // Desde aquí, sin esperas: nada puede cambiar entre leer el panel y reemplazarlo.
  const local = obtener();
  const mio = paraCuenta(local);
  const base = leerMarca()?.base ?? mio; // sin base conocida, manda la cuenta
  const unido = fusionar(base, mio, fila.datos) as Compartido;
  if (!iguales(unido, mio)) {
    sincronizar.aplicarDeOtroPanel(() => reemplazar(desdeCuenta(unido, local.conexion.clave, fotos)));
  }
  guardarMarca({ uid, version: fila.version, base: fila.datos });
  if (!iguales(unido, fila.datos)) programar(RETRASO_MS);
}

async function traer(): Promise<void> {
  const fila = await llamar<Fila | null>('leer_cuenta');
  if (!fila) return;
  publicar({ autorizada: fila.autorizada });
  if (fila.version !== leerMarca()?.version) await unir(fila);
}

async function guardarSiCambio(): Promise<void> {
  for (let intento = 0; intento < 4; intento++) {
    const marca = leerMarca();
    if (marca?.uid !== uid) return; // otra pestaña salió de la cuenta
    const datos = paraCuenta(obtener());
    if (marca.base && iguales(datos, marca.base)) return;
    publicar({ guardado: 'guardando' });
    const r = await llamar<Guardada>('guardar_cuenta', { p_datos: datos, p_version: marca.version });
    if (r.ok) {
      guardarMarca({ uid, version: r.version, base: datos });
      return;
    }
    await traer(); // otro ordenador guardó antes: se une y se vuelve a intentar
  }
  throw new Error('otro panel está guardando a la vez');
}

/** Guarda YA. Devuelve si la cuenta quedó al día. */
export async function guardarAhora(): Promise<boolean> {
  clearTimeout(espera);
  venceEn = Infinity;
  try {
    await enOrden(guardarSiCambio);
    reintento = REINTENTO_INICIAL_MS;
    publicar({ guardado: 'ok', mensaje: '' });
    void activarPermisos();
    return true;
  } catch (error) {
    publicar({ guardado: 'error', mensaje: `No se pudo guardar en tu cuenta (${(error as Error).message}). Se reintenta solo.` });
    programar(reintento);
    reintento = Math.min(reintento * 2, REINTENTO_MAXIMO_MS);
    return false;
  }
}

/** Guarda dentro de `ms`, o antes si ya había algo más urgente en espera. */
function programar(ms: number): void {
  const vence = Date.now() + ms;
  // Los cambios seguidos aplazan el guardado normal, pero nunca uno que venza después.
  if (ms > RETRASO_MS && vence > venceEn) return;
  clearTimeout(espera);
  venceEn = vence;
  espera = setTimeout(() => { void guardarAhora(); }, ms);
}

usarAlmacen.subscribe(alCambiarPanel);
function alCambiarPanel(ahora: EstadoPanel, antes: EstadoPanel): void {
  if (estado.fase !== 'dentro') return;
  const claves = Object.keys(ahora) as (keyof EstadoPanel)[];
  programar(claves.every((k) => k === 'regalos' || ahora[k] === antes[k]) ? RETRASO_REGALOS_MS : RETRASO_MS);
}

/**
 * Con la cuenta autorizada, la clave de Euler ya no hace falta en el panel ni en las URLs: se prueba un
 * permiso real y, si sale bien, se activan. No toca la elección de quien ya los activó o los quitó a mano.
 */
let probadoCon = '';
async function activarPermisos(): Promise<void> {
  const { usuario, permisos } = obtener().conexion;
  if (!estado.autorizada || permisos !== undefined || !usuario || usuario === probadoCon) return;
  probadoCon = usuario;
  try {
    await pedirPermiso({ panel: asegurarSecreto(), usuario });
    if (obtener().conexion.permisos === undefined) cambiarConexion({ permisos: true });
  } catch {
    // La función «permiso» todavía no conoce las cuentas o Euler falló: sigue la clave de siempre.
  }
}


// -----------------------------------------------------------------------------
// 5. Abrir la cuenta
// -----------------------------------------------------------------------------

const traerEnOrden = (): void => { if (estado.fase === 'dentro') void enOrden(traer).catch(() => {}); };

async function escuchar(canal: string): Promise<void> {
  dejarDeEscuchar();
  const actual = await conectarCliente();
  const suscripcion = actual.channel(`cuenta-${canal}`, { config: { private: false } })
    .on('broadcast', { event: 'cuenta' }, ({ payload }) => {
      // El aviso también llega a quien guardó: solo se lee si es más nuevo que lo de aquí.
      void enOrden(async () => {
        if (estado.fase === 'dentro' && Number(payload?.version) > (leerMarca()?.version ?? 0)) await traer();
      }).catch(() => {});
    })
    .subscribe((s) => { if (s === 'SUBSCRIBED') traerEnOrden(); }); // también tras un corte
  dejarDeEscuchar = () => { void actual.removeChannel(suscripcion); };
}

function yaDentro(fila: Omit<Fila, 'datos'>): void {
  publicar({ fase: 'dentro', autorizada: fila.autorizada, guardado: 'ok', mensaje: '', deLaCuenta: null });
  sincronizar.iniciar();
  void escuchar(fila.canal);
  programar(RETRASO_MS);
}

/** Crea o reemplaza lo de la cuenta con lo de este navegador. */
async function subirEste(version: number): Promise<void> {
  asegurarSecreto(); // la función `permiso` reconoce la cuenta por él
  const datos = paraCuenta(obtener());
  const r = await llamar<Guardada>('guardar_cuenta', { p_datos: datos, p_version: version });
  if (!r.ok) throw new Error('Tu cuenta cambió en otro ordenador. Vuelve a intentarlo.');
  guardarMarca({ uid, version: r.version, base: datos });
  yaDentro(r);
}

/** Deja en este navegador lo de la cuenta y recarga, para que todo el panel empiece con ello. */
async function bajarCuenta(fila: Fila): Promise<void> {
  const fotos = await fotosDe(fila.datos);
  const antes = obtener();
  if (tieneDatos(antes)) apartar(antes);
  reemplazar(desdeCuenta(fila.datos, antes.conexion.clave, fotos));
  guardarMarca({ uid, version: fila.version, base: fila.datos });
  location.reload();
}

/** Aparta lo que se va a reemplazar. Si no cabe, lanza: no se pierde nada sin poder deshacerlo. */
function apartar(panel: EstadoPanel): void {
  try {
    localStorage.setItem(CLAVE_ANTES, JSON.stringify(panel));
  } catch {
    throw new Error('Este navegador no tiene espacio para apartar los datos anteriores. No se cambió nada.');
  }
}

let filaPorElegir: Fila | null = null;

async function abrir(): Promise<void> {
  const marca = leerMarca();
  if (marca && marca.uid !== uid && tieneDatos(obtener())) { // lo de este navegador es de OTRA cuenta
    apartar(obtener());
    reemplazar(estadoInicial());
  }
  const fila = await llamar<Fila | null>('leer_cuenta');
  if (!fila) return subirEste(0);
  if (marca?.uid === uid) {
    await enOrden(() => unir(fila));
    return yaDentro(fila);
  }
  const deLaCuenta = desdeCuenta(fila.datos, '', {});
  if (!tieneDatos(obtener())) return bajarCuenta(fila);
  if (!tieneDatos(deLaCuenta)) return subirEste(fila.version);
  filaPorElegir = fila;
  return publicar({ fase: 'elegir', deLaCuenta, mensaje: '' });
}

/** La respuesta de la persona cuando este navegador y la cuenta tienen datos distintos. Puede lanzar. */
export async function elegir(cual: 'cuenta' | 'navegador'): Promise<void> {
  const fila = filaPorElegir;
  if (!fila) return;
  if (cual === 'cuenta') await bajarCuenta(fila);
  else {
    apartar(desdeCuenta(fila.datos, obtener().conexion.clave, await fotosDe(fila.datos)));
    await subirEste(fila.version);
  }
}

async function abrirConReintentos(sesion: Session): Promise<void> {
  uid = sesion.user.id;
  publicar({ fase: 'abriendo', correo: sesion.user.email || '', mensaje: '' });
  // Lo de este navegador todavía no es de la cuenta: los widgets siguen recibiendo cambios mientras tanto.
  if (!leerMarca()) sincronizar.iniciar();
  try {
    await abrir();
    reintento = REINTENTO_INICIAL_MS;
  } catch (error) {
    publicar({ mensaje: `No se pudo abrir tu cuenta: ${(error as Error).message}` });
    const actual = uid;
    setTimeout(() => { if (uid === actual && estado.fase === 'abriendo') void abrirConReintentos(sesion); }, reintento);
    reintento = Math.min(reintento * 2, REINTENTO_MAXIMO_MS);
  }
}


// -----------------------------------------------------------------------------
// 6. Entrar, crear, recuperar y salir
// -----------------------------------------------------------------------------

const MENSAJES: Readonly<Record<string, string>> = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  email_not_confirmed: 'Falta confirmar tu correo: abre el enlace que te enviamos y vuelve a entrar.',
  user_already_exists: 'Ya hay una cuenta con ese correo: entra con su contraseña.',
  email_exists: 'Ya hay una cuenta con ese correo: entra con su contraseña.',
  weak_password: `La contraseña es muy fácil: usa al menos ${LARGO_MINIMO} caracteres.`,
  same_password: 'Esa ya era tu contraseña: escribe una distinta.',
  email_address_invalid: 'Ese correo no es válido.',
  validation_failed: 'Revisa el correo: no parece válido.',
  signup_disabled: 'El registro de cuentas nuevas está cerrado.',
  email_provider_disabled: 'La entrada con correo está apagada en Supabase.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera una hora y vuelve a intentarlo.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
  email_address_not_authorized: 'Supabase todavía no puede enviar correos a esa dirección.',
};

function lanzar(error: { code?: string; message: string } | null): void {
  if (!error) return;
  throw new Error(MENSAJES[error.code || ''] || `No se pudo completar (${error.message}).`);
}

export async function entrar(correo: string, contrasena: string): Promise<void> {
  const { data, error } = await (await conectarCliente()).auth.signInWithPassword({ email: correo.trim(), password: contrasena });
  lanzar(error);
  if (data.session) await abrirConReintentos(data.session);
}

/** Devuelve true si ya entró, o false si antes hay que confirmar el correo. */
export async function crear(correo: string, contrasena: string): Promise<boolean> {
  if (contrasena.length < LARGO_MINIMO) throw new Error(MENSAJES.weak_password);
  const { data, error } = await (await conectarCliente()).auth.signUp({
    email: correo.trim(), password: contrasena, options: { emailRedirectTo: direccionPanel() },
  });
  lanzar(error);
  if (!data.session) return false;
  await abrirConReintentos(data.session);
  return true;
}

const direccionPanel = (): string => `${location.origin}${location.pathname}`;

export async function recuperar(correo: string): Promise<void> {
  const { error } = await (await conectarCliente()).auth.resetPasswordForEmail(correo.trim(), { redirectTo: direccionPanel() });
  lanzar(error);
}

export async function cambiarContrasena(contrasena: string): Promise<void> {
  if (contrasena.length < LARGO_MINIMO) throw new Error(MENSAJES.weak_password);
  const { auth } = await conectarCliente();
  const { error } = await auth.updateUser({ password: contrasena });
  lanzar(error);
  publicar({ recuperando: false });
  await reanudar(); // la cuenta se abre ahora: abrirla antes podría recargar la página a mitad del formulario
}

/** Sale de la cuenta en este navegador y lo deja vacío. Si algo no se pudo guardar, no sale y lanza. */
export async function salir(): Promise<void> {
  if (estado.fase === 'dentro' && !(await guardarAhora())) {
    throw new Error('Hay cambios que no se han podido guardar en tu cuenta. Revisa tu internet y vuelve a intentarlo.');
  }
  const seGuardo = estado.fase === 'dentro';
  dejarDeEscuchar();
  clearTimeout(espera);
  publicar({ fase: 'fuera' });
  uid = '';
  await (await conectarCliente()).auth.signOut({ scope: 'local' });
  if (seGuardo) {
    try { localStorage.removeItem(CLAVE_CUENTA); } catch { /* bloqueado */ }
    reemplazar(estadoInicial());
  }
  location.reload();
}

/** Usar el panel sin cuenta en este navegador (o volver a la pantalla de entrada). */
export function usarSinCuenta(si: boolean): void {
  try {
    if (si) localStorage.setItem(CLAVE_SIN_CUENTA, '1');
    else localStorage.removeItem(CLAVE_SIN_CUENTA);
  } catch { /* bloqueado: vale solo hasta recargar */ }
  publicar({ sinCuenta: si });
}


// -----------------------------------------------------------------------------
// 7. Arranque (lo llama panel/main.tsx después de cargar el almacén)
// -----------------------------------------------------------------------------

export async function iniciar(): Promise<void> {
  publicar({ sinCuenta: leerTexto(CLAVE_SIN_CUENTA) === '1' || !nubeActiva() });
  if (!nubeActiva()) return;
  // Los enlaces de los correos de Supabase vuelven con la sesión en el #.
  const delCorreo = new URLSearchParams(location.hash.slice(1));
  const vuelve = delCorreo.has('access_token');
  const falla = delCorreo.get('error_description');
  if (falla) history.replaceState(null, '', `${location.pathname}#/cuenta`);
  if (!vuelve && !leerTexto(CLAVE_SESION)) {
    sincronizar.iniciar();
    if (falla) publicar({ sinCuenta: false, mensaje: 'El enlace del correo ya no sirve: pide otro.' });
    return;
  }

  publicar({ fase: 'abriendo', recuperando: delCorreo.get('type') === 'recovery' });
  await reanudar();
}

async function reanudar(): Promise<void> {
  try {
    const { data, error } = await (await conectarCliente()).auth.getSession();
    if (data.session && estado.recuperando) return publicar({ correo: data.session.user.email || '' });
    if (data.session) return await abrirConReintentos(data.session);
    // Sin internet no se puede renovar la sesión, pero sigue guardada: se reintenta.
    if (error && leerTexto(CLAVE_SESION)) throw error;
    publicar({ fase: 'fuera', recuperando: false, mensaje: 'Tu sesión terminó: vuelve a entrar.', sinCuenta: false });
    sincronizar.iniciar();
  } catch {
    publicar({ mensaje: 'No hay conexión con Supabase. Se reintenta solo.' });
    setTimeout(() => { void reanudar(); }, reintento);
    reintento = Math.min(reintento * 2, REINTENTO_MAXIMO_MS);
  }
}

if (typeof window !== 'undefined') {
  // Otra pestaña entró, salió o cambió de cuenta: esta empieza de nuevo con lo mismo.
  addEventListener('storage', (ev) => {
    if (ev.key === CLAVE_CUENTA && leerMarca(ev.oldValue)?.uid !== leerMarca(ev.newValue)?.uid) location.reload();
  });
  document.addEventListener('visibilitychange', () => {
    if (estado.fase !== 'dentro') return;
    if (document.visibilityState === 'hidden') { if (venceEn !== Infinity) void guardarAhora(); }
    else traerEnOrden();
  });
}
