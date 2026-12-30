// =============================================================================
// nucleo/nube.ts — Cambios en vivo con Supabase (lo usan el panel y los widgets)
//
// Sin Supabase, toda la configuración de un widget viaja en su URL (#c=…) y hay que volver
// a copiarla tras cada cambio. Con Supabase, la URL solo lleva usuario, clave e identificador
// del widget (w); la configuración se guarda en Supabase y el widget la recibe al instante.
//
//   Panel  ──guardar_widget(id, secreto, config)──►  Supabase  ──Realtime "widget-<id>"──►  Widget
//
// Cola de retos (sección 5): al revés que la configuración, aquí los widgets SÍ escriben:
//   Ruleta / tragamonedas / cola.html ──agregar_reto──►  Supabase  ──Realtime "retos-<cola>"──►  Cola y panel
//   Panel ──marcar_reto / vaciar_retos (con el secreto)──►  Supabase
//
// Bailarinas (sección 6): el panel guarda sus fotos (guardar_foto, con el secreto) y los widgets
// las leen (leer_fotos); el widget registro.html anota sus regalos (anotar_regalos) y el panel
// lee el registro (leer_sesiones / leer_registro, con el secreto). Los widgets «Bailarinas en
// pantalla» y «Créditos finales» leen solo el resumen del LIVE actual (leer_pantalla, sin secreto).
//
// La base de datos está descrita en supabase/esquema.sql, bailarinas.sql, sonidos.sql, resultados.sql, pantalla.sql y mascotas.sql. Si SUPABASE_URL o SUPABASE_CLAVE
// están vacíos, todo funciona como antes (configuración completa en la URL).
// Los hooks useConfigEnVivo y useRetos (src/hooks/) envuelven las suscripciones de aquí.
// (Port 1:1 de legado/js/nube.js; la librería ahora sale de npm, misma versión 2.117.2.)
// Secciones: 1. Proyecto · 2. Identificadores · 3. Leer y guardar · 4. Escuchar cambios
//            5. Cola de retos · 6. Bailarinas · 7. Resultados de las rondas
//            8. Bailarinas en pantalla · 9. Show por rondas en vivo
// =============================================================================

import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { ConfigWidget } from '../tipos/widgets';


// -----------------------------------------------------------------------------
// 1. Proyecto de Supabase
// -----------------------------------------------------------------------------
// Están en Supabase → Project Settings → API. La clave es la pública ("publishable" o
// "anon"): está hecha para ir en páginas web; la tabla solo se toca con las funciones
// de esquema.sql. NUNCA pongas aquí la clave secreta ("secret" o "service_role").

export const SUPABASE_URL = 'https://sjiptivsxisnyleyanxk.supabase.co';
export const SUPABASE_CLAVE = 'sb_publishable_toPcSh0sxSlOwfF_CktJ3w_PKnYIoiQ';

/** ¿Está configurado Supabase? */
export const nubeActiva = (): boolean => Boolean(SUPABASE_URL && SUPABASE_CLAVE);

/** Estado de una suscripción: `ok` = escuchando. */
export type AlEstadoNube = (ok: boolean, mensaje: string) => void;


// -----------------------------------------------------------------------------
// 2. Identificadores
// -----------------------------------------------------------------------------

/** Texto aleatorio e imposible de adivinar, apto para URL (16 bytes → 22 caracteres). */
export function idAleatorio(bytes = 16): string {
  const datos = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...datos)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}


// -----------------------------------------------------------------------------
// 3. Leer y guardar (funciones de la base de datos, por HTTP)
// -----------------------------------------------------------------------------

async function llamar<T>(funcion: string, datos: Record<string, unknown>): Promise<T> {
  const respuesta = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${funcion}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_CLAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });
  if (!respuesta.ok) {
    const detalle = (await respuesta.json().catch(() => ({}))) as { message?: string };
    throw new Error(detalle.message || `Supabase respondió ${respuesta.status}`);
  }
  return (respuesta.status === 204 ? null : await respuesta.json()) as T;
}

/** La configuración guardada de un widget, o `null` si todavía no hay. */
export const leerConfigNube = (id: string): Promise<ConfigWidget | null> =>
  llamar<ConfigWidget | null>('leer_widget', { p_id: id });

/** Guarda la configuración de un widget; Supabase avisa solo a los widgets abiertos. */
export const guardarConfigNube = (id: string, secreto: string, config: ConfigWidget): Promise<unknown> =>
  llamar('guardar_widget', { p_id: id, p_secreto: secreto, p_config: config });


/**
 * Registra el código de acceso del widget (ver supabase/acceso.sql): con él pide sus permisos de Euler.
 * Reemplaza al anterior, que deja de servir. Pide el secreto.
 */
export const guardarAccesoNube = (id: string, secreto: string, codigo: string): Promise<unknown> =>
  llamar('guardar_acceso', { p_id: id, p_secreto: secreto, p_codigo: codigo });

/** ¿Está instalado supabase/acceso.sql? Prueba con un widget que no existe: así no cambia nada. */
export async function accesoInstalado(): Promise<boolean> {
  try {
    await guardarAccesoNube(idAleatorio(), idAleatorio(), idAleatorio());
    return true;
  } catch (error) {
    const mensaje = (error as Error).message;
    if (/secreto no corresponde/i.test(mensaje)) return true;
    if (/guardar_acceso/i.test(mensaje)) return false; // PostgREST: «Could not find the function…»
    throw error;
  }
}


// -----------------------------------------------------------------------------
// 4. Escuchar cambios (Realtime Broadcast)
// -----------------------------------------------------------------------------

let cliente: SupabaseClient | null = null; // un solo cliente de Realtime por página (puede escuchar varios canales)

/**
 * Se suscribe al canal público `canal` y llama `releer()` al conectarse, al reconectarse y
 * con cada aviso `evento`. Devuelve una función para dejar de escuchar.
 * La librería se carga aparte (import dinámico): solo la descargan las páginas que escuchan.
 */
async function escucharCanal(canal: string, evento: string, releer: () => void, alEstado: AlEstadoNube = () => {}): Promise<() => void> {
  const { createClient } = await import('@supabase/supabase-js');
  cliente ??= createClient(SUPABASE_URL, SUPABASE_CLAVE, { auth: { persistSession: false } });
  const actual = cliente;
  const suscripcion: RealtimeChannel = actual
    .channel(canal, { config: { private: false } })
    .on('broadcast', { event: evento }, releer)
    .subscribe((estado) => {
      if (estado === 'SUBSCRIBED') {
        alEstado(true, 'Cambios en vivo activos');
        releer();
      } else if (estado !== 'CLOSED') {
        // CHANNEL_ERROR o TIMED_OUT: la librería reintenta sola.
        alEstado(false, 'Cambios en vivo: reconectando…');
      }
    });
  return () => { void actual.removeChannel(suscripcion); };
}

/**
 * Llama `alRecibir(config)` con la configuración actual y cada vez que el panel la cambie.
 * Al conectarse (y al reconectarse tras un corte) vuelve a leerla, por si hubo cambios
 * mientras no estaba escuchando. `alEstado(ok, mensaje)` informa cómo va la conexión.
 *
 * El canal es público: cualquiera que conozca el id podría mandar un mensaje por él. Por eso
 * el aviso solo sirve de señal y la configuración se lee siempre de la tabla (leer_widget),
 * que solo cambia quien tiene el secreto.
 * Devuelve una función para dejar de escuchar.
 */
export async function escucharConfigNube(
  id: string, alRecibir: (config: ConfigWidget) => void, alEstado: AlEstadoNube = () => {},
): Promise<() => void> {
  async function releer(): Promise<void> {
    try {
      const config = await leerConfigNube(id);
      if (config) alRecibir(config);
    } catch (error) {
      alEstado(false, `No se pudo leer la configuración: ${(error as Error).message}`);
    }
  }
  return escucharCanal(`widget-${id}`, 'config', () => { void releer(); }, alEstado);
}


// -----------------------------------------------------------------------------
// 5. Cola de retos (tabla `retos`, ver supabase/esquema.sql)
// -----------------------------------------------------------------------------
// La cola se identifica con el id del widget "Cola de retos" (su `w`).

export interface Reto {
  id: number | string;
  texto: string;
  usuario: string;
  origen: string;
  imagen: string;
  cantidad: number;
  creado: string;
  hecho?: string | null;
}

/** Lo que devuelve leer_retos. */
export interface ColaDeRetos {
  /** Del más viejo al más nuevo, hasta 200. */
  pendientes: Reto[];
  total: number;
  /** Los 10 últimos hechos. */
  hechos: Reto[];
}

export interface RetoNuevo {
  texto: string;
  usuario?: string;
  origen?: string;
  imagen?: string;
  cantidad?: number;
}

/**
 * Agrega un reto al final de la cola. Lo llaman los widgets en OBS (no hace falta el secreto).
 * Devuelve el id del reto nuevo.
 */
export const agregarReto = (cola: string, { texto, usuario = '', origen = '', imagen = '', cantidad = 1 }: RetoNuevo): Promise<unknown> =>
  llamar('agregar_reto', {
    p_cola: cola, p_texto: texto, p_usuario: usuario, p_origen: origen, p_imagen: imagen, p_cantidad: cantidad,
  });

/** { pendientes, total, hechos } */
export const leerRetos = (cola: string): Promise<ColaDeRetos> => llamar<ColaDeRetos>('leer_retos', { p_cola: cola });

/** Marca un reto como hecho (o, con `hecho = false`, lo devuelve a pendiente). Pide el secreto. */
export const marcarReto = (cola: string, secreto: string, id: Reto['id'], hecho = true): Promise<unknown> =>
  llamar('marcar_reto', { p_cola: cola, p_secreto: secreto, p_id: id, p_hecho: hecho });

/** Borra todos los retos de la cola (pendientes y hechos). Pide el secreto. */
export const vaciarRetos = (cola: string, secreto: string): Promise<unknown> =>
  llamar('vaciar_retos', { p_cola: cola, p_secreto: secreto });

/**
 * Llama `alRecibir(cola)` (lo que devuelve leerRetos) al conectarse y cada vez que la cola
 * cambie. Además relee cada `respaldoMs`, por si se perdió un aviso. Devuelve una función
 * para dejar de escuchar.
 */
export async function escucharRetos(
  cola: string,
  alRecibir: (datos: ColaDeRetos) => void,
  { alEstado = () => {}, respaldoMs = 30000 }: { alEstado?: AlEstadoNube; respaldoMs?: number } = {},
): Promise<() => void> {
  let ultima = 0;
  async function releer(): Promise<void> {
    const pedido = ++ultima;
    try {
      const datos = await leerRetos(cola);
      if (pedido === ultima) alRecibir(datos); // si llegaron dos avisos seguidos, vale la última lectura
    } catch (error) {
      alEstado(false, `No se pudo leer la cola de retos: ${(error as Error).message}`);
    }
  }
  const dejar = await escucharCanal(`retos-${cola}`, 'retos', () => { void releer(); }, alEstado);
  const respaldo = setInterval(() => { void releer(); }, respaldoMs);
  return () => {
    clearInterval(respaldo);
    dejar();
  };
}


// -----------------------------------------------------------------------------
// 6. Bailarinas: fotos y registro de regalos (ver supabase/bailarinas.sql)
// -----------------------------------------------------------------------------
// El registro se identifica con el id del widget "Registro de bailarinas" (su `w`).

/** Guarda (o reemplaza) una foto ya recortada (data:image/…;base64,…). Pide el secreto. */
export const guardarFoto = (registro: string, secreto: string, id: string, datos: string): Promise<unknown> =>
  llamar('guardar_foto', { p_registro: registro, p_secreto: secreto, p_id: id, p_datos: datos });

/** Borra una foto que ya no usa ninguna bailarina. Pide el secreto. */
export const borrarFoto = (registro: string, secreto: string, id: string): Promise<unknown> =>
  llamar('borrar_foto', { p_registro: registro, p_secreto: secreto, p_id: id });

/** Las fotos pedidas, { id: datos } (las que no existen no vienen). Hasta 24 a la vez. */
export const leerFotos = (ids: readonly string[]): Promise<Record<string, string>> =>
  llamar<Record<string, string> | null>('leer_fotos', { p_ids: ids.slice(0, 24) }).then((r) => r || {});

/** Guarda un sonido propio de las alertas (data:audio/…;base64,…). Pide el secreto. Ver supabase/sonidos.sql. */
export const guardarSonido = (widget: string, secreto: string, id: string, datos: string): Promise<unknown> =>
  llamar('guardar_sonido', { p_widget: widget, p_secreto: secreto, p_id: id, p_datos: datos });

/** Borra un sonido que ya no se usa. Pide el secreto. */
export const borrarSonido = (widget: string, secreto: string, id: string): Promise<unknown> =>
  llamar('borrar_sonido', { p_widget: widget, p_secreto: secreto, p_id: id });

/** Un sonido, o `null` si no existe. */
export const leerSonido = (id: string): Promise<string | null> => llamar<string | null>('leer_sonido', { p_id: id });

/** Un regalo anotado para una bailarina, tal como viaja a anotar_regalos. */
export interface FilaRegistro {
  /** Id único (lo pone el widget: un reintento no repite la fila). */
  id: string;
  /** El LIVE (sesión). */
  s: string;
  /** Id de la bailarina y su nombre en ese momento. */
  b: string;
  bn: string;
  /** Quién lo envió (apodo y id de la cuenta). */
  u: string;
  uid: string;
  /** Regalo: id, nombre y cantidad. */
  g: string;
  gn: string;
  n: number;
  /** Monedas para esta bailarina (su parte) y del regalo completo. */
  m: number;
  p: number;
  /** Entre cuántas bailarinas se repartió. */
  k: number;
  /** activador = el suyo · equipo = el de un equipo de varias · apoyo = un regalo de alguien que ya la había activado. */
  o: 'activador' | 'equipo' | 'apoyo';
  /** Hora (ms). */
  h: number;
}

/** Anota regalos en el registro (hasta 200). Lo llama el widget en OBS. Devuelve cuántos eran nuevos. */
export const anotarRegalos = (registro: string, filas: readonly FilaRegistro[]): Promise<number> =>
  llamar<number>('anotar_regalos', { p_registro: registro, p_filas: filas });

/** Un LIVE del registro, con su resumen. */
export interface SesionRegistro {
  sesion: string;
  /** Primer y último regalo (ms). */
  desde: number;
  hasta: number;
  monedas: number;
  filas: number;
  personas: number;
}

/** Los LIVE del registro, del más reciente al más viejo (hasta 300). Pide el secreto. */
export const leerSesiones = (registro: string, secreto: string): Promise<SesionRegistro[]> =>
  llamar<SesionRegistro[] | null>('leer_sesiones', { p_registro: registro, p_secreto: secreto }).then((r) => r || []);

/** Una fila del registro como la devuelve leer_registro (arreglo compacto, ver bailarinas.sql). */
export type FilaRegistroLeida = [
  id: string, sesion: string, bailarina: string, nombre: string, usuario: string, uid: string,
  giftId: string, regalo: string, cantidad: number, monedas: number, total: number, partes: number,
  origen: FilaRegistro['o'], hora: number,
];

/** Las filas de los LIVE pedidos (hasta 31), en orden de hora. Pide el secreto. */
export const leerRegistro = (registro: string, secreto: string, sesiones: readonly string[]): Promise<FilaRegistroLeida[]> =>
  llamar<FilaRegistroLeida[] | null>('leer_registro', { p_registro: registro, p_secreto: secreto, p_sesiones: sesiones.slice(0, 31) })
    .then((r) => r || []);

/** Borra un LIVE completo del registro. Pide el secreto. Devuelve cuántas filas borró. */
export const borrarSesion = (registro: string, secreto: string, sesion: string): Promise<number> =>
  llamar<number>('borrar_sesion', { p_registro: registro, p_secreto: secreto, p_sesion: sesion });


// -----------------------------------------------------------------------------
// 7. Resultados de las rondas (ver supabase/resultados.sql)
// -----------------------------------------------------------------------------
// El widget anota quién ganó cada ronda (el panel no ve los puntos); el Torneo por llaves lo lee.

/**
 * El resultado de una ronda: g = ganador (índice del equipo, -1 = empate) · p = puntos de cada uno ·
 * sg = solo en el Duelo VS a varias rondas: quién ganó la serie (-1 = todavía nadie).
 */
export interface DatosResultado {
  g: number;
  p: number[];
  sg?: number;
}

export interface Resultado {
  ronda: number;
  datos: DatosResultado;
  creado: string;
}

/** Anota (o reemplaza) el resultado de la ronda `ronda` del widget `widget`. Lo llama el widget en OBS. */
export const anotarResultado = (widget: string, ronda: number, datos: DatosResultado): Promise<unknown> =>
  llamar('anotar_resultado', { p_widget: widget, p_ronda: ronda, p_datos: datos });

/** Los últimos resultados del widget (hasta 50), del más nuevo al más viejo. */
export const leerResultados = (widget: string): Promise<Resultado[]> =>
  llamar<Resultado[] | null>('leer_resultados', { p_widget: widget }).then((r) => r || []);


// -----------------------------------------------------------------------------
// 7b. Liga de la semana (ver supabase/liga.sql y src/nucleo/liga.ts)
// -----------------------------------------------------------------------------
// Cada competencia anota sus rondas en la liga; la liga (y las competencias, para la insignia
// de la líder) leen la tabla ya sumada. El panel lee el detalle y puede anular una ronda.

/**
 * Una ronda de la liga: c = competencia · g = lado ganador (-1 = nadie) · e = [[ids, monedas]] por lado.
 * Solo el «Show por rondas» (2026-12-18) manda además: p = cuántas victorias vale (sin `p`, 1) ·
 * x = 1 si es un premio y no una ronda jugada (la campeona del show) · n = qué fue («FINAL»…).
 */
export interface DatosLiga {
  c: string;
  g: number;
  e: [string[], number][];
  p?: number;
  x?: 1;
  n?: string;
}

/** Una ronda leída: w = widget · r = ronda · d = datos · t = hora (ms). */
export interface RondaLiga {
  w: string;
  r: number;
  d: DatosLiga;
  t: number;
}

/** Una fila de la tabla: b = bailarina · v = victorias · m = monedas · j = rondas jugadas. */
export interface FilaLiga {
  b: string;
  v: number;
  m: number;
  j: number;
}

/** Anota (o reemplaza) una ronda en la liga. Lo llama el widget de la competencia en OBS. */
export const anotarLiga = (liga: string, widget: string, ronda: number, semana: number, datos: DatosLiga): Promise<unknown> =>
  llamar('anotar_liga', { p_liga: liga, p_widget: widget, p_ronda: ronda, p_semana: semana, p_datos: datos });

/** Las rondas de una semana, de la más vieja a la más nueva. */
export const leerLiga = (liga: string, semana: number): Promise<RondaLiga[]> =>
  llamar<RondaLiga[] | null>('leer_liga', { p_liga: liga, p_semana: semana }).then((r) => r || []);

/** La tabla de una semana ya sumada (de la primera a la última). */
export const leerTablaLiga = (liga: string, semana: number): Promise<FilaLiga[]> =>
  llamar<FilaLiga[] | null>('leer_tabla_liga', { p_liga: liga, p_semana: semana }).then((r) => r || []);

/** Anula una ronda de la liga (pide el secreto). Devuelve cuántas borró (0 o 1). */
export const borrarRondaLiga = (liga: string, secreto: string, widget: string, ronda: number): Promise<number> =>
  llamar<number>('borrar_ronda_liga', { p_liga: liga, p_secreto: secreto, p_widget: widget, p_ronda: ronda });


// -----------------------------------------------------------------------------
// 8. Bailarinas en pantalla (ver supabase/pantalla.sql)
// -----------------------------------------------------------------------------
// Lo que se ve en pantalla del LIVE actual del registro: no pide el secreto.

/** Una bailarina en el LIVE actual: b = id · m = monedas · p = personas · f = [[apodo, monedas]] (sus mayores apoyos). */
export interface BailarinaEnPantalla {
  b: string;
  m: number;
  p: number;
  f: [string, number][];
}

/** El LIVE actual del registro (la sesión del último regalo). Horas en ms; `ahora` = la del servidor. */
export interface LiveEnPantalla {
  sesion: string;
  desde: number;
  hasta: number;
  ahora: number;
  bailarinas: BailarinaEnPantalla[];
}

/** El LIVE actual del registro con hasta `personas` apoyos por bailarina (0 a 300). Lo llaman los widgets en OBS. */
export const leerPantalla = (registro: string, personas: number): Promise<LiveEnPantalla | null> =>
  llamar<LiveEnPantalla | null>('leer_pantalla', { p_registro: registro, p_personas: personas });

/** Lo acumulado por una bailarina en TODOS sus LIVE: b = id · m = diamantes (ver supabase/mascotas.sql). */
export interface TotalMascota {
  b: string;
  m: number;
}

/** Los diamantes de siempre de cada bailarina (Mascotas de bailarinas). No pide el secreto. */
export const leerMascotas = (registro: string): Promise<TotalMascota[] | null> =>
  llamar<TotalMascota[] | null>('leer_mascotas', { p_registro: registro });


// -----------------------------------------------------------------------------
// 9. Show por rondas en vivo (2026-12-18): Realtime Broadcast "show-<w>", sin tabla
// -----------------------------------------------------------------------------
// El widget show.html en OBS manda cada segundo lo que se ve (fase, puntos, MVP…) por el canal
// público "show-<w>"; el panel y la pantalla de retorno (show.html?vista=retorno) lo escuchan.
// No se guarda nada: es solo para mirar. Cualquiera que conozca el `w` podría mandar algo por el
// canal, por eso quien lo escucha solo lo muestra y nunca decide nada con eso.

export interface CanalShow {
  /** Manda el estado (si el canal todavía no está listo, se descarta: el siguiente llega en 1 s). */
  enviar(datos: unknown): void;
  cerrar(): void;
}

/** Abre el canal para mandar el estado del show. */
export async function abrirCanalShow(id: string): Promise<CanalShow> {
  const { createClient } = await import('@supabase/supabase-js');
  cliente ??= createClient(SUPABASE_URL, SUPABASE_CLAVE, { auth: { persistSession: false } });
  const actual = cliente;
  let listo = false;
  const canal = actual
    .channel(`show-${id}`, { config: { private: false, broadcast: { self: false } } })
    .subscribe((estado) => { listo = estado === 'SUBSCRIBED'; });
  return {
    enviar(datos) {
      if (listo) void canal.send({ type: 'broadcast', event: 'estado', payload: datos });
    },
    cerrar() { void actual.removeChannel(canal); },
  };
}

/** Escucha el estado del show que manda OBS. Devuelve una función para dejar de escuchar. */
export async function escucharShow(id: string, alRecibir: (datos: unknown) => void, alEstado: AlEstadoNube = () => {}): Promise<() => void> {
  const { createClient } = await import('@supabase/supabase-js');
  cliente ??= createClient(SUPABASE_URL, SUPABASE_CLAVE, { auth: { persistSession: false } });
  const actual = cliente;
  const canal = actual
    .channel(`show-${id}`, { config: { private: false } })
    .on('broadcast', { event: 'estado' }, (mensaje: { payload?: unknown }) => alRecibir(mensaje.payload))
    .subscribe((estado) => {
      if (estado === 'SUBSCRIBED') alEstado(true, 'Escuchando el show de OBS');
      else if (estado !== 'CLOSED') alEstado(false, 'Show en vivo: reconectando…');
    });
  return () => { void actual.removeChannel(canal); };
}
