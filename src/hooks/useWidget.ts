// =============================================================================
// hooks/useWidget.ts — Arranque común de un widget (OBS / TikTok LIVE Studio)
//
// Es el iniciarWidget del código original, como hook. Cada widget lo llama una vez:
//
//   const widget = useWidget({ alConfig: motor.aplicarConfig, alEvento: motor.alEvento });
//   … <PildoraEstado widget={widget} />
//
// Qué hace, en este orden (el mismo de siempre):
//   1. Lee la URL: #c= (usuario, clave o código de acceso `x` y, o bien el identificador `w`, o bien toda la
//      configuración), ?fondo=1 (fondo gris y píldora de estado, vista previa del panel) y
//      ?prueba=1 (no se conecta a TikTok: solo recibe eventos de prueba del panel) y
//      ?escena=1 (va dentro de la escena única, escena.html: no se conecta por su cuenta; la
//      escena tiene LA conexión y le pasa cada evento real con { tipo: 'live' }).
//   2. Antes de pintar: aplica el estilo (`est`) y entrega la configuración inicial a
//      `alConfig`: la de la URL o, con `w`, la última recibida de Supabase (caché en
//      localStorage "live-tools:widget:<w>"), por si Supabase no responde.
//   3. Con `w`: escucha Supabase (useConfigEnVivo). Cada configuración nueva se guarda en la
//      caché y se aplica sin recargar, salvo que sea más vieja (`_v`) que la que ya tiene.
//      El usuario que manda el panel (`u`) gana sobre el de la URL; la clave o el código
//      salen siempre de la URL. Si cambia el usuario, espera 2 s sin cambios y se reconecta con el nuevo.
//      Lo mismo con la fuente (`pl`, dirección del puente local; sin valor = Euler Stream): la
//      que manda el panel gana, así se pasa de Euler al puente sin volver a copiar las URLs.
//   4. Mensajes del panel (postMessage del mismo origen): simular → alEvento;
//      tema → solo el estilo; config → la configuración completa (sin recargar).
//      En la escena (?escena=1), también live → alEvento (solo de la página que lo contiene).
//      Si cambia el #c= de la URL, recarga la página (lo más seguro es empezar de cero).
//   5. Se conecta al LIVE con useTikTokLive (salvo en prueba, si faltan usuario o clave, o si el
//      widget no lo necesita: `conLive: false`) y avisa el estado a la vista previa del panel
//      (avisarPadre). Sin conexión innecesaria no se gasta el límite de conexiones de Euler.
// `alConfig` debe poder llamarse muchas veces: aplica la configuración nueva sin perder el
// estado del widget. Los eventos de prueba y los reales llegan por el mismo `alEvento`.
// =============================================================================

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { configDanada, leerConfig } from '../nucleo/configUrl';
import { esDireccionPuente, limpiarUsuario } from '../nucleo/euler';
import { avisarPadre } from '../nucleo/mensajes';
import { aplicarTema } from '../nucleo/tema';
import type { EventoLive } from '../tipos/eventos';
import type { TemaEntrada } from '../tipos/tema';
import type { ConfigBase, ConfigWidget } from '../tipos/widgets';
import { useConfigEnVivo } from './useConfigEnVivo';
import { useTikTokLive } from './useTikTokLive';

/** Copia de la última configuración recibida de Supabase, por widget (clave + identificador). */
export const CLAVE_CACHE = 'live-tools:widget:';
/** Tras un cambio de usuario desde el panel, cuánto esperar antes de reconectar. */
export const ESPERA_CAMBIO_USUARIO_MS = 2000;

export const MENSAJES_WIDGET = {
  danada: 'La configuración de la URL está dañada. Cópiala de nuevo desde el panel.',
  prueba: 'Modo prueba: sin conexión a TikTok',
  faltan: 'Falta el usuario de TikTok o el código de acceso en la URL: cópiala de nuevo desde el panel.',
  sinLive: 'Este widget no se conecta al LIVE: solo lee lo que anota el Registro de bailarinas.',
  escena: 'En la escena única: recibe el LIVE de la escena',
} as const;

export interface OpcionesWidget<C extends ConfigBase = ConfigWidget> {
  /** Cada configuración: al arrancar y en cada cambio en vivo (o de la vista previa). */
  alConfig: (config: C) => void;
  /** Eventos del LIVE y de prueba. */
  alEvento: (evento: EventoLive) => void;
  /** false = no se conecta al LIVE (el widget solo lee Supabase); los eventos de prueba sí llegan. */
  conLive?: boolean;
  /** Con conLive false: lo que dice la píldora (por defecto, el texto de los widgets del Registro). */
  mensajeSinLive?: string;
}

export interface EstadoWidget {
  /** Estado de la conexión (o del modo prueba) para la píldora y la vista previa. */
  ok: boolean;
  mensaje: string;
  /** ?prueba=1: vista previa del panel, sin conexión. */
  prueba: boolean;
  /** ?fondo=1: fondo gris y píldora de estado visible. */
  vistaPrevia: boolean;
  /** ?escena=1: dentro de la escena única (los eventos del LIVE los pasa la escena). */
  enEscena: boolean;
}


// -----------------------------------------------------------------------------
// Caché y arranque
// -----------------------------------------------------------------------------

function leerCache(id: string): ConfigWidget | null {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_CACHE + id) || 'null') as ConfigWidget | null;
  } catch {
    return null;
  }
}

function guardarCache(id: string, config: ConfigWidget): void {
  try {
    localStorage.setItem(CLAVE_CACHE + id, JSON.stringify(config));
  } catch {
    // Sin almacenamiento: el widget sigue funcionando, solo que sin copia de respaldo.
  }
}

/**
 * La configuración que llega de Supabase, con el usuario de la URL si no trae uno, y la clave y el
 * id de la URL. La fuente (`pl`): la del panel si la configuración ya viene de él (`_v`); si no
 * (caché vacía), la de la URL.
 */
const combinarConUrl = (config: ConfigWidget, cfgUrl: ConfigWidget): ConfigWidget =>
  ({ ...config, u: config?.u || cfgUrl.u, k: cfgUrl.k, x: cfgUrl.x, w: cfgUrl.w, pl: config?._v ? config.pl : cfgUrl.pl });

/** La dirección del puente local de una configuración, o '' (= Euler Stream). */
function servidorDe(config: ConfigWidget | null | undefined): string {
  const pl = config?.pl;
  return esDireccionPuente(pl) ? pl.trim().replace(/\/$/, '') : '';
}

interface Arranque {
  vistaPrevia: boolean;
  prueba: boolean;
  enEscena: boolean;
  danada: boolean;
  /** Lo que trae el #c= (null si no trae nada o viene dañado). */
  cfgUrl: ConfigWidget | null;
  /** La configuración que se aplica al arrancar (null si la URL viene dañada). */
  inicial: ConfigWidget | null;
  /** `_v` de la configuración inicial (las más viejas que lleguen después se ignoran). */
  version: number;
  usuario: string;
  /** Dirección del puente local, o '' = Euler Stream. */
  servidor: string;
  puedeConectar: boolean;
  /** Con qué pedir los permisos temporales (sin valor = URL con la clave). */
  acceso?: { widget: string; codigo: string };
}

/** Todo lo que se sabe al abrir la página (solo lecturas: URL y caché). */
function prepararArranque(): Arranque {
  const parametros = new URLSearchParams(location.search);
  const leida = leerConfig();
  const danada = configDanada(leida);
  const cfgUrl = danada || !leida ? null : (leida as ConfigWidget);
  let inicial: ConfigWidget | null = null;
  let version = 0;
  if (!danada) {
    if (cfgUrl?.w) {
      const cache = leerCache(String(cfgUrl.w)) || {};
      version = Number(cache._v) || 0;
      inicial = combinarConUrl(cache, cfgUrl);
    } else {
      inicial = cfgUrl || {};
    }
  }
  const prueba = parametros.get('prueba') === '1';
  const enEscena = parametros.get('escena') === '1';
  const usuario = limpiarUsuario(inicial?.u || cfgUrl?.u || '');
  return {
    vistaPrevia: parametros.get('fondo') === '1',
    prueba,
    enEscena,
    danada,
    cfgUrl,
    inicial,
    version,
    usuario,
    servidor: servidorDe(inicial),
    acceso: cfgUrl?.w && cfgUrl.x ? { widget: String(cfgUrl.w), codigo: String(cfgUrl.x) } : undefined,
    // En la escena no se conecta: una sola conexión (la de la escena) para todos los widgets.
    puedeConectar: !danada && !prueba && !enEscena && Boolean(usuario) && Boolean(cfgUrl?.k || (cfgUrl?.w && cfgUrl.x)),
  };
}


// -----------------------------------------------------------------------------
// Hook
// -----------------------------------------------------------------------------

export function useWidget<C extends ConfigBase = ConfigWidget>({ alConfig, alEvento, conLive = true, mensajeSinLive = MENSAJES_WIDGET.sinLive }: OpcionesWidget<C>): EstadoWidget {
  const [arranque] = useState(prepararArranque);
  const manejadores = useRef({ alConfig, alEvento });
  manejadores.current = { alConfig, alEvento };
  const version = useRef(arranque.version);
  const esperaUsuario = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [usuario, setUsuario] = useState(arranque.usuario);
  const esperaServidor = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [servidor, setServidor] = useState(arranque.servidor);

  // Con la conexión abierta, un usuario nuevo espera 2 s (no se reconecta en cada tecla).
  const seguirUsuario = useRef((pedido: string) => {
    if (!arranque.puedeConectar) return;
    clearTimeout(esperaUsuario.current);
    esperaUsuario.current = setTimeout(() => {
      const limpio = limpiarUsuario(pedido);
      if (limpio) setUsuario(limpio);
    }, ESPERA_CAMBIO_USUARIO_MS);
  }).current;

  // Lo mismo con la fuente (Euler ↔ puente local): solo la que manda el panel por Supabase (`_v`).
  const seguirServidor = useRef((config: ConfigWidget) => {
    if (!arranque.puedeConectar || !config._v) return;
    clearTimeout(esperaServidor.current);
    const pedido = servidorDe(config);
    esperaServidor.current = setTimeout(() => setServidor(pedido), ESPERA_CAMBIO_USUARIO_MS);
  }).current;

  /** Estilo + configuración del widget + usuario y fuente (lo que hacía el alConfig de iniciarWidget). */
  const aplicarConfig = useRef((config: ConfigWidget) => {
    aplicarTema(config.est);
    manejadores.current.alConfig(config as unknown as C);
    if (config.u) seguirUsuario(String(config.u));
    seguirServidor(config);
  }).current;

  // 2. Configuración inicial, antes de pintar.
  useLayoutEffect(() => {
    if (arranque.vistaPrevia) document.body.classList.add('vista-previa');
    if (arranque.inicial) {
      aplicarTema(arranque.inicial.est);
      manejadores.current.alConfig(arranque.inicial as unknown as C);
    }
  }, [arranque]);

  // 3. Cambios en vivo desde Supabase (solo si la URL trae `w`).
  useConfigEnVivo(arranque.danada ? undefined : arranque.cfgUrl?.w as string | undefined, (config) => {
    const cfgUrl = arranque.cfgUrl;
    if (!cfgUrl?.w) return;
    guardarCache(String(cfgUrl.w), config);
    const v = Number(config?._v) || 0;
    if (v && v <= version.current) return;
    version.current = v;
    aplicarConfig(combinarConUrl(config, cfgUrl));
  });

  // 4. Mensajes del panel y cambios del #c=.
  useEffect(() => {
    const alCambiarHash = (): void => location.reload();
    const alMensaje = (ev: MessageEvent): void => {
      if (ev.origin !== location.origin) return;
      const datos = ev.data as { tipo?: string; evento?: EventoLive; est?: TemaEntrada; config?: ConfigWidget } | null;
      if (datos?.tipo === 'simular' && datos.evento) manejadores.current.alEvento(datos.evento);
      if (datos?.tipo === 'tema' && datos.est) aplicarTema(datos.est);
      if (datos?.tipo === 'config' && datos.config) aplicarConfig(datos.config);
      // Eventos reales que reparte la escena única: solo de la página que contiene al widget.
      if (datos?.tipo === 'live' && datos.evento && arranque.enEscena && ev.source === window.parent) {
        manejadores.current.alEvento(datos.evento);
      }
    };
    addEventListener('hashchange', alCambiarHash);
    addEventListener('message', alMensaje);
    return () => {
      removeEventListener('hashchange', alCambiarHash);
      removeEventListener('message', alMensaje);
      clearTimeout(esperaUsuario.current);
      clearTimeout(esperaServidor.current);
    };
  }, [aplicarConfig, arranque]);

  // 5. Conexión al LIVE y su estado.
  const conexion = useTikTokLive({
    usuario,
    clave: String(arranque.cfgUrl?.k || ''),
    acceso: arranque.acceso,
    servidor,
    activo: arranque.puedeConectar && conLive,
    alEvento: (evento) => manejadores.current.alEvento(evento),
  });
  const estado = arranque.danada ? { ok: false, mensaje: MENSAJES_WIDGET.danada }
    : arranque.prueba ? { ok: true, mensaje: MENSAJES_WIDGET.prueba }
      : arranque.enEscena ? { ok: true, mensaje: MENSAJES_WIDGET.escena }
      : !conLive ? { ok: true, mensaje: mensajeSinLive }
      : !arranque.puedeConectar ? { ok: false, mensaje: MENSAJES_WIDGET.faltan }
        : conexion;

  useEffect(() => {
    if (!estado.mensaje) return;
    console.log(`[widget] ${estado.mensaje}`);
    avisarPadre({ tipo: 'estado', ok: estado.ok, mensaje: estado.mensaje });
  }, [estado.ok, estado.mensaje]);

  return { ok: estado.ok, mensaje: estado.mensaje, prueba: arranque.prueba, vistaPrevia: arranque.vistaPrevia, enEscena: arranque.enEscena };
}
