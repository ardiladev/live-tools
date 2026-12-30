// =============================================================================
// nucleo/euler.ts — Conexión con TikTok vía Euler Stream o el puente local (servicio, sin React)
//
// Euler Stream ofrece un WebSocket que entrega los eventos del LIVE ya decodificados en JSON.
// Se usa desde el navegador con un permiso temporal (nucleo/permiso.ts) o, como antes, con la API key
// en la URL del WebSocket. El puente local (puente/)
// ofrece el mismo WebSocket desde el PC de la transmisión: solo cambia la dirección (`servidor`). Los widgets lo usan a
// través del hook useTikTokLive (src/hooks/) y el panel desde src/panel/estado/envivo.ts.
// (Port 1:1 de la sección 3 de legado/js/comun.js.)
// =============================================================================

import type { EventoLive, MensajeEuler, UsuarioEuler } from '../tipos/eventos';
import type { AjustesConexion } from '../tipos/panel';
import { crearContadorLikes } from './contadorLikes';
import { imagenDe, normalizar } from './eventos';
import { ErrorPermiso, type Permiso } from './permiso';
import { crearRastreadorRegalos } from './rastreadorRegalos';

export const URL_EULER = 'wss://ws.eulerstream.com';
export const ESPERA_INICIAL_MS = 3000;
export const ESPERA_MAXIMA_MS = 60000;

/**
 * Puente local (2026-12-21, carpeta puente/ del repo): un programa que corre en el PC de la
 * transmisión y se conecta a TikTok desde ahí (su IP, su región), para cuando TikTok oculta el LIVE
 * en la región de los servidores de Euler. Habla igual que Euler: mismos parámetros, misma forma de
 * los mensajes y mismos códigos de cierre. Esta es su dirección si no se cambió el puerto.
 */
export const PUENTE_POR_DEFECTO = 'ws://127.0.0.1:21300';

/** ¿Es una dirección de WebSocket válida para el puente (ws:// o wss://, sin ruta ni parámetros)? */
export const esDireccionPuente = (url: unknown): url is string =>
  typeof url === 'string' && /^wss?:\/\/[\w.-]+(:\d{1,5})?\/?$/i.test(url.trim());

/** La dirección del puente si la fuente es el puente local (y es válida); '' = Euler Stream. */
export const servidorDe = (c: Partial<AjustesConexion> | undefined): string =>
  (c?.fuente === 'local' ? (esDireccionPuente(c.puente) ? c.puente.trim().replace(/\/$/, '') : PUENTE_POR_DEFECTO) : '');

/** «Cuando toque»: la espera sale de esperaSinLive (crece con los intentos seguidos sin LIVE). */
const SIN_LIVE = 'sinLive';

/**
 * Cuánto esperar tras `intentos` intentos seguidos sin LIVE: 1 min los 10 primeros, 2 min los 10
 * siguientes y luego 5 min. El plan gratuito de Euler permite 1.500 solicitudes al día: a uno por
 * minuto, un widget olvidado en OBS gastaba 1.440; así, unas 300. Al conectarse vuelve a empezar.
 */
export const esperaSinLive = (intentos: number): number => (intentos < 10 ? 1 : intentos < 20 ? 2 : 5) * 60000;

/**
 * Códigos con los que Euler Stream cierra el WebSocket (los mismos de su SDK oficial).
 * El segundo valor es cuánto esperar antes de reintentar; `null` = no reintentar.
 * Cuando la cuenta no está en vivo la espera crece (esperaSinLive); `{t}` es esa espera.
 */
export const CIERRES: Readonly<Record<number, readonly [string, number | null | typeof SIN_LIVE]>> = {
  4400: ['Datos inválidos: revisa el usuario de TikTok.', null],
  4401: ['La clave de Euler Stream no es válida.', null],
  4403: ['La clave no tiene permiso para esta cuenta.', null],
  4404: ['@{u} no está en vivo. Reintentando en {t} min…', SIN_LIVE],
  4005: ['@{u} terminó el LIVE. Reintentando en {t} min…', SIN_LIVE],
  4429: ['Se alcanzó un límite de Euler Stream (conexiones o solicitudes). Reintentando en {t} min…', SIN_LIVE],
  4555: ['Se cumplieron 8 h de conexión. Reconectando…', 2000],
  // Los de abajo se agregaron el 2026-12-21 (antes salían como «Se perdió la conexión»). 4556 y 4557
  // son los que más se ven cuando TikTok oculta el LIVE en la región de Euler: ahí sirve el puente.
  4006: ['No llegó ningún evento en 5 min. Reconectando…', 5000],
  4500: ['TikTok cerró la conexión. Reconectando…', 5000],
  4556: ['No se pudieron leer los eventos del LIVE de @{u} (¿restringido en la región del servidor?). Reintentando en 30 s…', 30000],
  4557: ['No se pudieron leer los datos de la sala de @{u} (¿restringido en la región del servidor?). Reintentando en 30 s…', 30000],
  4410: ['El puente local no acepta esta página (revisa «origenes» en puente/ajustes.json).', null],
};

/** Cierre del navegador cuando no logró abrir el WebSocket (nadie respondió en esa dirección). */
const SIN_RESPUESTA = 1006;
/** Euler no aceptó la credencial: con un permiso puede ser que caducó, así que se pide otro. */
const CREDENCIAL_RECHAZADA = 4401;

/** Estado de la conexión: `final` = se rindió (clave mala, usuario inválido…). */
export type AlEstadoConexion = (ok: boolean, mensaje: string, final?: boolean) => void;

export interface OpcionesConexion {
  usuario: string;
  /** API key de Euler ('' si se usan permisos, o si el puente local tiene la suya). */
  clave: string;
  /** Pide un permiso temporal antes de cada conexión con Euler, en lugar de usar la clave. */
  pedirPermiso?: () => Promise<Permiso>;
  /** Cada evento normalizado (regalos ya contados una vez; likes con la cantidad ajustada). */
  alEvento: (evento: EventoLive) => void;
  alEstado: AlEstadoConexion;
  /** Dirección del puente local (ws://…); vacío = Euler Stream. */
  servidor?: string;
  /** Para pruebas: cómo crear el WebSocket. */
  crearSocket?: (url: string) => WebSocket;
}

export interface ConexionLive {
  /** Desconecta a propósito (no reintenta). */
  cerrar(): void;
}

/** Normaliza el usuario como lo escribe la persona: sin @ y sin espacios a los lados. */
export const limpiarUsuario = (usuario: unknown): string => String(usuario || '').replace(/^@/, '').trim();

/** Cuántas personas recuerda el directorio de perfiles (las más viejas se olvidan). */
const MAX_PERFILES = 3000;

/**
 * Directorio de perfiles (2026-12-18, Show por rondas): recuerda la foto y el @ de cada cuenta (por
 * su id) y se los agrega a sus eventos. Así un regalo, que se cuenta después (rastreadorRegalos),
 * también lleva la foto. Solo se agrega lo que TikTok mandó; sin id de cuenta, nada.
 */
export function crearPerfiles() {
  const perfiles = new Map<string, { foto?: string; cuenta?: string }>();
  return {
    anotar(user: UsuarioEuler | undefined): void {
      const uid = String(user?.userId || '');
      if (!uid) return;
      const foto = imagenDe(user?.profilePicture);
      const perfil: { foto?: string; cuenta?: string } = {};
      if (/^https:\/\//i.test(foto)) perfil.foto = foto;
      if (user?.uniqueId) perfil.cuenta = String(user.uniqueId).replace(/^@/, '');
      if (!perfil.foto && !perfil.cuenta) return;
      perfiles.delete(uid);
      perfiles.set(uid, perfil);
      if (perfiles.size > MAX_PERFILES) perfiles.delete(perfiles.keys().next().value as string);
    },
    agregar<E extends EventoLive>(evento: E): E {
      const uid = 'uid' in evento ? evento.uid : undefined;
      const perfil = uid ? perfiles.get(uid) : undefined;
      return perfil ? { ...evento, ...perfil } : evento;
    },
  };
}

/** Se conecta al LIVE de `usuario` y reintenta solo cuando tiene sentido. */
export function conectarTikTok({
  usuario: usuarioPedido, clave, pedirPermiso, alEvento, alEstado, servidor = '', crearSocket = (url) => new WebSocket(url),
}: OpcionesConexion): ConexionLive {
  const usuario = limpiarUsuario(usuarioPedido);
  const base = servidor || URL_EULER;
  let ws: WebSocket | null = null;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let cerrado = false;
  let espera = ESPERA_INICIAL_MS;
  let intentosSinLive = 0;
  const perfiles = crearPerfiles();
  const alRegalo = crearRastreadorRegalos((e) => alEvento(perfiles.agregar(e)));
  const likes = crearContadorLikes(); // vive entre reconexiones: recupera los likes del corte

  function procesarMensaje(m: MensajeEuler): void {
    // Euler confirma que ya está conectado a la sala con cualquiera de estos dos.
    if (m.type === 'tiktok.connect' || m.type === 'roomInfo') {
      espera = ESPERA_INICIAL_MS;
      intentosSinLive = 0;
      alEstado(true, `Conectado al LIVE de @${usuario}`);
      return;
    }
    perfiles.anotar(m.data?.user);
    if (m.type === 'WebcastGiftMessage') {
      if (m.data) alRegalo(m.data);
      return;
    }
    const evento = normalizar(m);
    if (evento) alEvento(perfiles.agregar(evento.tipo === 'like' ? likes.ajustar(evento) : evento));
  }

  function reintentar(ms: number): void {
    temporizador = setTimeout(() => { void conectar(); }, ms);
  }

  /** La espera de un corte genérico: se duplica hasta 1 min, para no martillar el servicio. */
  function esperaCreciente(): number {
    const actual = espera;
    espera = Math.min(espera * 2, ESPERA_MAXIMA_MS);
    return actual;
  }

  /** La espera sin LIVE. El puente local consulta a TikTok desde el PC, no gasta el cupo: siempre 1 min. */
  const esperaLarga = (): number => esperaSinLive(servidor ? 0 : intentosSinLive++);

  const parametrosDirectos: Record<string, string> = { uniqueId: usuario, ...(clave ? { apiKey: clave } : {}) };

  /** Pide el permiso y arma los parámetros; null si no lo hubo (ya avisó y, si sirve, reintentará). */
  async function parametrosConPermiso(pedir: () => Promise<Permiso>): Promise<Record<string, string> | null> {
    try {
      const permiso = await pedir();
      return { uniqueId: permiso.usuario, jwtKey: permiso.jwt };
    } catch (error) {
      if (cerrado) return null;
      const final = error instanceof ErrorPermiso && error.final;
      // Si Euler rechazó la clave o llegó al límite, insistir gasta más cupo: se espera como sin LIVE.
      const limite = error instanceof ErrorPermiso && ['limite', 'euler_clave'].includes(error.codigo);
      alEstado(false, `${(error as Error).message}${final ? '' : ' Reintentando…'}`, final);
      if (!final) reintentar(limite ? esperaLarga() : esperaCreciente());
      return null;
    }
  }

  async function conectar(): Promise<void> {
    alEstado(false, servidor ? `Conectando con @${usuario} por el puente local…` : `Conectando con @${usuario}…`);
    likes.reconectado();
    // Con la clave (o el puente) se abre enseguida; solo el permiso hace esperar.
    const parametros = servidor || !pedirPermiso ? parametrosDirectos : await parametrosConPermiso(pedirPermiso);
    if (!parametros || cerrado) return;
    ws = crearSocket(`${base}?${new URLSearchParams(parametros)}`);

    ws.onmessage = (ev: MessageEvent) => {
      if (typeof ev.data !== 'string') return;
      let paquete: unknown;
      try {
        paquete = JSON.parse(ev.data);
      } catch {
        return;
      }
      // Por defecto Euler agrupa varios mensajes en { messages: [...] }.
      const p = paquete as { messages?: unknown; type?: unknown } | null;
      const mensajes: MensajeEuler[] = Array.isArray(p?.messages)
        ? (p.messages as MensajeEuler[])
        : p?.type ? [p as MensajeEuler] : [];
      mensajes.forEach(procesarMensaje);
    };

    ws.onclose = (ev: CloseEvent) => {
      if (cerrado) return;
      const permisoRechazado = ev.code === CREDENCIAL_RECHAZADA && !servidor && Boolean(pedirPermiso);
      const conocido = permisoRechazado
        ? ['Euler Stream no aceptó el permiso. Reintentando en {t} min…', SIN_LIVE] as const
        : CIERRES[ev.code];
      const detalle = ev.reason ? `: ${ev.reason}` : '';
      const generico = servidor && ev.code === SIN_RESPUESTA
        ? `No responde el puente local (${servidor}): ¿está abierta la ventana «Iniciar puente»? Reintentando…`
        : `Se perdió la conexión (código ${ev.code}${detalle}). Reintentando…`;
      const [plantilla, regla] = conocido || [generico, esperaCreciente()];
      const reintento = regla === SIN_LIVE ? esperaLarga() : regla;
      alEstado(false, plantilla.replace('{u}', usuario).replace('{t}', String((reintento || 0) / 60000)), reintento === null);
      if (reintento !== null) reintentar(reintento);
    };
  }

  void conectar();

  return {
    cerrar() {
      cerrado = true;
      clearTimeout(temporizador);
      ws?.close(1000);
      alEstado(false, 'Desconectado');
    },
  };
}
