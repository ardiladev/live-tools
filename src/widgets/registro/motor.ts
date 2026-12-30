// =============================================================================
// widgets/registro/motor.ts — Reglas del widget "Registro de bailarinas" (sin React)
//
// Anota en Supabase cada regalo que le corresponde a cada bailarina, para llevar la cuenta de
// cuánto generó cada una en cada LIVE y quién la apoyó.
//
// Regla (elegida por el usuario el 2026-11-24, «activación de todo el LIVE»):
//   - Quien envía el regalo ACTIVADOR de una bailarina queda «con ella» (ese regalo ya cuenta).
//   - Desde ahí, TODOS sus regalos se le anotan a ella, haya o no un juego corriendo, hasta que
//     envíe el activador de otra (entonces se cambia; lo anotado se queda donde estaba).
//   - Equipos de varias bailarinas (en la batalla, la barra de activación o el duelo): quien
//     envía el regalo del equipo queda con TODAS, y cada regalo suyo se reparte entre ellas en
//     partes iguales (una fila por bailarina con su parte). El regalo del equipo solo une gente
//     mientras ese juego no haya terminado (`sr`, ver config.ts).
//   - Quien no ha activado a nadie no se anota.
//   - Un LIVE = una sesión: tras 2 horas sin regalos (o con «LIVE nuevo» del panel, `ro`) empieza
//     otra y se olvida quién estaba con quién.
//
// Modo número (`nm`, 2026-12-14; elegido por el usuario: «solo con competencia en curso»):
//   - El activador de una bailarina ya no une a nadie. Quien escribe en el chat el número de una
//     (el de la semana, ver src/nucleo/numeros.ts) MIENTRAS hay una competencia en curso (`cp`: en
//     marcha o en pausa) queda con ella: el primer regalo después se anota como «activador» y los
//     demás como «apoyo». Si escribe otro número, se cambia.
//   - Cuando ya no hay ninguna competencia en curso (pasados los 3 s de gracia del final), nadie
//     sigue con nadie: en la próxima competencia hay que volver a escribir el número. Lo mismo con
//     cada ronda nueva (`so`).
//   - Los equipos de la Subasta de canciones (`eq`) siguen como antes, con su regalo.
//   - Show por rondas (`sw`, 2026-12-30): lo mismo que se ve en el show. El número se puede escribir en
//     cualquier momento y vale para todos los shows (hasta «borrar uniones»); se anota lo que se
//     regale con el show en curso. Si además hay una competencia, manda el número escrito en ella.
//   - Rotación en solitario de Zukaa (`zk`, 2026-12-30): mientras una está al frente, TODOS los regalos se le
//     anotan a ella (como «apoyo»), aunque la persona haya escrito el número de otra.
//   - El LIVE nuevo tras 2 horas sin regalos empieza con lo primero que llegue, un número o un
//     regalo: el primer regalo no puede borrar a quienes ya escribieron su número.
// Precio: el que manda TikTok; si no, las «monedas del activador» de esa bailarina (o del
// equipo) si ese regalo es su activador; si no, el del Buscador de regalos (`pr`); si no, 1.
//
// Lo anotado espera en una fila (guardada en este navegador: una recarga o un corte de red no
// pierde nada) y se manda en tandas de hasta 200 cada 1,5 s; si Supabase falla, se reintenta.
// Cada fila tiene su propio id: un reintento nunca la repite. En la vista previa del panel
// (?prueba=1) se ve todo, pero no se manda ni se guarda nada.
// Secciones: 1. Estado · 2. Configuración · 3. Sesión y guardado · 4. Regalos · 5. Envío
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { escribirGuardado, GRACIA_MS, leerGuardado, prueba as modoPrueba } from '../../nucleo/juego';
import { anotarRegalos, idAleatorio, type FilaRegistro } from '../../nucleo/nube';
import { equipoPorNumero, modoNumero, rondaEnCurso } from '../../nucleo/numeros';
import { leerReloj } from '../../nucleo/reloj';
import { bailarinaAlFrente, type RotacionConfig } from '../../nucleo/turnos';
import type { EventoChat, EventoLive, EventoRegalo } from '../../tipos/eventos';
import type { RelojRonda } from '../../tipos/reloj';
import {
  normalizarBailarina, normalizarEquipo,
  type BailarinaRegistro, type ConfigRegistro, type EquipoRegistro,
} from './config';

export const CLAVE_GUARDADO = 'live-tools:registro:';
/** Sin regalos durante este tiempo, el siguiente ya es de otro LIVE. */
export const LIVE_NUEVO_MS = 2 * 3600 * 1000;
export const MAX_ACTIVACIONES = 5000;   // personas recordadas (las más antiguas se olvidan)
export const MAX_PENDIENTES = 5000;     // filas esperando a Supabase (tras un corte muy largo)
export const LOTE = 200;                // filas por envío (el máximo de anotar_regalos)
export const ENVIO_MS = 1500;           // se espera un momento para mandar varias juntas
export const REINTENTOS_MS = [2000, 5000, 15000, 30000, 60000];
export const MAX_ULTIMAS = 12;


// -----------------------------------------------------------------------------
// 1. Estado (lo que se ve en la vista previa)
// -----------------------------------------------------------------------------

export type OrigenAnotacion = FilaRegistro['o'] | 'nadie';

/** Un regalo visto, para la lista de la vista previa. */
export interface Anotacion {
  id: string;
  hora: number;
  usuario: string;
  regalo: string;
  cantidad: number;
  /** Monedas del regalo completo. */
  total: number;
  /** Nombres de las bailarinas a las que se anotó ([] = nadie: esa persona no ha activado a ninguna). */
  para: string[];
  origen: OrigenAnotacion;
}

export interface TotalBailarina {
  id: string;
  nombre: string;
  monedas: number;
}

export interface EstadoRegistro {
  activo: boolean;
  /** Las bailarinas con lo que llevan en este LIVE (de mayor a menor). */
  totales: TotalBailarina[];
  ultimas: Anotacion[];
  /** Filas esperando a Supabase. */
  pendientes: number;
  /** Personas que ya activaron a alguna bailarina en este LIVE. */
  activaciones: number;
  /** Último problema al mandar ('' = todo bien). */
  error: string;
}

export interface MotorRegistro extends Observable<EstadoRegistro> {
  aplicarConfig(cfg: ConfigRegistro): void;
  alEvento(evento: EventoLive): void;
}

export interface OpcionesMotorRegistro {
  ahora?: () => number;
  mandar?: (registro: string, filas: readonly FilaRegistro[]) => Promise<unknown>;
  idNuevo?: () => string;
  prueba?: boolean;
}

/** Lo que se guarda en este navegador (clave live-tools:registro:<w>). */
interface Guardado {
  /** Última `ro` vista. */
  ro: number;
  /** Sesión (LIVE) actual y hora del último regalo. */
  s: string;
  u: number;
  /** Quién está con quién: [persona, ids de bailarinas]. */
  af: [string, string[]][];
  /** Filas sin mandar. */
  pend: FilaRegistro[];
  /** Monedas de cada bailarina en esta sesión. */
  tot: Record<string, number>;
  /** Modo número: quién escribió el número de quién [persona, id de la bailarina, 1 = aún sin regalo]. */
  an?: [string, string, number][];
  /** Modo número: la ronda en que se escribieron esos números. */
  so?: number;
  /** Show por rondas: quién escribió el número de quién (como `an`) y el último «borrar uniones» visto. */
  us?: [string, string, number][];
  bu?: number;
}

/** Persona → { b: id de la bailarina, nuevo: aún no ha regalado desde que escribió el número }. */
type Uniones = Map<string, { b: string; nuevo: boolean }>;

/** Un show que nadie terminó deja de contar tras 6 horas (como showEnCurso en panel/datos/numeros.ts). */
const SHOW_MAXIMO_MS = 6 * 3600 * 1000;

const empacarUniones = (m: Uniones): [string, string, number][] => [...m].map(([persona, x]) => [persona, x.b, x.nuevo ? 1 : 0]);
const desempacarUniones = (lista: unknown): Uniones => new Map((Array.isArray(lista) ? lista : [])
  .filter((a) => Array.isArray(a) && a[0] && typeof a[1] === 'string')
  .map(([persona, b, nuevo]) => [String(persona), { b: String(b), nuevo: nuevo === 1 }]));

const redondear = (n: number): number => Math.round(n * 10000) / 10000;

export function crearMotorRegistro({
  ahora = Date.now, mandar = anotarRegalos, idNuevo = () => idAleatorio(12), prueba = modoPrueba,
}: OpcionesMotorRegistro = {}): MotorRegistro {
  const estado = crearEstadoObservable<EstadoRegistro>({
    activo: true, totales: [], ultimas: [], pendientes: 0, activaciones: 0, error: '',
  });


  // ---------------------------------------------------------------------------
  // 2. Configuración
  // ---------------------------------------------------------------------------
  let registro = '';
  let activo = true;
  let bailarinas = new Map<string, BailarinaRegistro>();
  let activadores = new Map<string, BailarinaRegistro>();  // giftId → bailarina
  let equipos: EquipoRegistro[] = [];
  let precios: Record<string, number> = {};
  let cargado = false;
  let numero = false;                                       // modo número (`nm`)
  let competencias: RelojRonda[] = [];                      // relojes de las competencias con números (`cp`)
  let sorteo = 0;                                           // `so`
  let show = { inicio: 0, bailarinas: new Set<string>() };  // Show por rondas (`sw`)
  let rotacion: RotacionConfig | undefined;                 // rotación de Zukaa (`zk`)

  function aplicarConfig(cfg: ConfigRegistro): void {
    const lista = (Array.isArray(cfg.bl) ? cfg.bl : []).map(normalizarBailarina).filter((b) => b.id);
    bailarinas = new Map(lista.map((b) => [b.id, b]));
    activadores = new Map();
    for (const b of lista) if (b.giftId && !activadores.has(b.giftId)) activadores.set(b.giftId, b);
    equipos = (Array.isArray(cfg.eq) ? cfg.eq : []).map(normalizarEquipo).filter((e) => e.giftId && e.bailarinas.length);
    precios = cfg.pr && typeof cfg.pr === 'object' ? cfg.pr : {};
    activo = cfg.ac !== 0;
    numero = modoNumero(cfg);
    competencias = (Array.isArray(cfg.cp) ? cfg.cp : []).filter((t) => t && typeof t === 'object').slice(0, 20);
    sorteo = Number(cfg.so) || 0;
    const sw = cfg.sw && typeof cfg.sw === 'object' ? cfg.sw : {};
    show = { inicio: Number(sw.sh) || 0, bailarinas: new Set(Array.isArray(sw.b) ? sw.b.map(String) : []) };

    rotacion = cfg.zk && typeof cfg.zk === 'object' ? cfg.zk : undefined;

    if (!cargado) {
      cargado = true;
      registro = String(cfg.w || '');
      cargar(registro);
    }
    const ro = Number(cfg.ro) || 0;
    if (ro !== guardado.ro) {
      // La primera configuración solo adopta su `ro`; un cambio después es «LIVE nuevo».
      if (guardado.ro !== -1) nuevaSesion();
      guardado.ro = ro;
      guardar();
    }
    // Ronda nueva: lo que cada quien escribió era de otra.
    if (sorteo !== (guardado.so ?? 0)) {
      porNumero = new Map();
      guardado.so = sorteo;
      guardar();
    }
    const borradas = Number(sw.bu) || 0;
    if (borradas > (guardado.bu ?? 0)) {
      porShow = new Map();
      guardado.bu = borradas;
      guardar();
    }
    publicar();
    programarEnvio();
  }


  // ---------------------------------------------------------------------------
  // 3. Sesión y guardado
  // ---------------------------------------------------------------------------
  let guardado: Guardado = { ro: -1, s: '', u: 0, af: [], pend: [], tot: {} };
  let activaciones = new Map<string, string[]>();
  let porNumero: Uniones = new Map(); // modo número: las de la competencia en curso
  let porShow: Uniones = new Map();   // las del Show por rondas (no se borran con un LIVE nuevo: el show las conserva)
  let ultimas: Anotacion[] = [];
  let error = '';

  function cargar(w: string): void {
    const previo = leerGuardado<Guardado>(CLAVE_GUARDADO + (w || 'url'));
    if (!previo) return;
    guardado = {
      ro: Number.isFinite(previo.ro) ? Number(previo.ro) : -1,
      s: String(previo.s || ''),
      u: Number(previo.u) || 0,
      af: Array.isArray(previo.af) ? previo.af : [],
      pend: Array.isArray(previo.pend) ? previo.pend.slice(-MAX_PENDIENTES) : [],
      tot: previo.tot && typeof previo.tot === 'object' ? previo.tot : {},
      ...(Number.isFinite(previo.so) ? { so: Number(previo.so) } : {}),
      ...(Number.isFinite(previo.bu) ? { bu: Number(previo.bu) } : {}),
    };
    activaciones = new Map(guardado.af.filter((a) => Array.isArray(a) && Array.isArray(a[1])));
    porNumero = desempacarUniones(previo.an);
    porShow = desempacarUniones(previo.us);
  }

  function guardar(): void {
    guardado.af = [...activaciones];
    if (porNumero.size || guardado.an) guardado.an = empacarUniones(porNumero);
    if (porShow.size || guardado.us) guardado.us = empacarUniones(porShow);
    escribirGuardado(CLAVE_GUARDADO + (registro || 'url'), guardado);
  }

  /** Empieza otro LIVE: nadie está con nadie y los totales vuelven a 0 (lo pendiente se manda igual). */
  function nuevaSesion(): void {
    guardado.s = '';
    guardado.tot = {};
    activaciones = new Map();
    porNumero = new Map();
    ultimas = [];
  }

  /** Tras 2 horas sin regalos, lo primero que llegue (un número o un regalo) ya es de otro LIVE. */
  function revisarSesion(momento: number): void {
    if (guardado.s && momento - guardado.u > LIVE_NUEVO_MS) nuevaSesion();
  }

  function publicar(): void {
    const totales = [...bailarinas.values()]
      .map((b) => ({ id: b.id, nombre: b.nombre, monedas: redondear(guardado.tot[b.id] || 0) }))
      .sort((a, b) => b.monedas - a.monedas);
    const unidas = new Set([...activaciones.keys(), ...porNumero.keys(), ...(showEnCurso(ahora()) ? porShow.keys() : [])]);
    estado.fijar({ activo, totales, ultimas, pendientes: guardado.pend.length, activaciones: unidas.size, error });
  }


  // ---------------------------------------------------------------------------
  // 4. Regalos
  // ---------------------------------------------------------------------------

  /** ¿El regalo de este equipo todavía une gente? (hasta que su juego termina). */
  function equipoAbierto(e: EquipoRegistro, momento: number): boolean {
    if (!e.soloConReloj) return true;
    const { estado: reloj } = leerReloj(e.reloj, momento);
    return reloj !== 'fin' || momento - (Number(e.reloj.fin) || 0) < GRACIA_MS;
  }

  /** A quién activa este regalo (y cuánto vale si TikTok no manda el precio), o null. */
  function activacionDe(giftId: string, momento: number): { ids: string[]; origen: FilaRegistro['o']; valor: number } | null {
    const equipo = equipos.find((e) => e.giftId === giftId && equipoAbierto(e, momento));
    if (equipo) {
      const ids = equipo.bailarinas.filter((id) => bailarinas.has(id));
      if (ids.length) return { ids, origen: ids.length > 1 ? 'equipo' : 'activador', valor: equipo.valor };
    }
    const b = numero ? undefined : activadores.get(giftId); // en modo número, el activador ya no une
    return b ? { ids: [b.id], origen: 'activador', valor: b.valor } : null;
  }

  /** Modo número: ¿hay alguna competencia en curso (o recién terminada, en sus 3 s de gracia)? */
  function hayCompetencia(momento: number): boolean {
    return competencias.some((t) => rondaEnCurso(t, momento)
      || (leerReloj(t, momento).estado === 'fin' && momento - (Number(t.fin) || 0) < GRACIA_MS));
  }

  /** ¿Hay un Show por rondas en curso? (desde «Iniciar show» hasta «Terminar show»). */
  const showEnCurso = (momento: number): boolean => show.inicio > 0 && momento - show.inicio < SHOW_MAXIMO_MS;

  /** Sin competencia en curso, nadie sigue con nadie (hay que volver a escribir el número). */
  function soltarSinCompetencia(momento: number): void {
    if (numero && porNumero.size && !prueba && !hayCompetencia(momento)) porNumero = new Map();
  }

  /** Une a la persona con la bailarina `b`. Devuelve si cambió algo. */
  function unir(uniones: Uniones, persona: string, b: string): boolean {
    if (uniones.get(persona)?.b === b) return false;
    uniones.delete(persona); // al final del mapa: es la más reciente
    uniones.set(persona, { b, nuevo: true });
    while (uniones.size > MAX_ACTIVACIONES) uniones.delete(uniones.keys().next().value as string);
    return true;
  }

  /** La clave de una persona (por su cuenta; si no viene, por su apodo). */
  const personaDe = (ev: { uid?: string; usuario: string }): string =>
    (ev.uid ? `u:${ev.uid}` : `n:${String(ev.usuario || '').trim().toLowerCase()}`);

  /** Modo número: quien escribe el número de una bailarina (con una competencia en curso, o si está en el show) queda con ella. */
  function alChat(ev: EventoChat): void {
    if (!activo || !numero) return;
    const lista = [...bailarinas.values()].filter((b) => b.numero > 0);
    const b = lista[equipoPorNumero(ev.texto, lista.map((x) => [x.numero]))];
    if (!b) return;
    const momento = ahora();
    // En la vista previa del panel se puede escribir aunque no haya competencia en curso.
    const enCompetencia = prueba || competencias.some((t) => rondaEnCurso(t, momento));
    const enShow = show.bailarinas.has(b.id);
    if (!enCompetencia && !enShow) return;
    revisarSesion(momento);
    soltarSinCompetencia(momento);
    const persona = personaDe(ev);
    const cambioCompetencia = enCompetencia && unir(porNumero, persona, b.id);
    const cambioShow = enShow && unir(porShow, persona, b.id);
    if (!cambioCompetencia && !cambioShow) return;
    guardar();
    publicar();
  }

  function alRegalo(ev: EventoRegalo): void {
    if (!activo) return;
    const momento = ahora();
    revisarSesion(momento);
    if (!guardado.s) guardado.s = idNuevo();
    guardado.u = momento;

    const persona = personaDe(ev);
    const giftId = String(ev.giftId);
    soltarSinCompetencia(momento);
    const frente = bailarinaAlFrente(rotacion, momento);
    const alFrente = bailarinas.has(frente) ? frente : '';
    const suNumero = !numero || alFrente ? undefined
      : porNumero.get(persona) ?? (showEnCurso(momento) ? porShow.get(persona) : undefined);
    const activa = suNumero || alFrente ? null : activacionDe(giftId, momento);
    if (activa) {
      activaciones.delete(persona); // al final del mapa: es la más reciente
      activaciones.set(persona, activa.ids);
      while (activaciones.size > MAX_ACTIVACIONES) activaciones.delete(activaciones.keys().next().value as string);
    }
    const ids = (alFrente ? [alFrente] : suNumero ? [suNumero.b] : (activaciones.get(persona) || [])).filter((id) => bailarinas.has(id));

    const cantidad = Math.max(1, Number(ev.cantidad) || 1);
    const precio = Number(ev.diamantes) > 0 ? Number(ev.diamantes)
      : (activa?.valor || Number(precios[giftId]) || 1);
    const total = precio * cantidad;
    const parte = redondear(total / Math.max(1, ids.length));
    // El primer regalo después de escribir el número cuenta como la activación.
    const origen: FilaRegistro['o'] = suNumero ? (suNumero.nuevo ? 'activador' : 'apoyo') : activa ? activa.origen : 'apoyo';
    if (suNumero) suNumero.nuevo = false;

    const filas: FilaRegistro[] = ids.map((id) => ({
      id: idNuevo(), s: guardado.s, b: id, bn: bailarinas.get(id)?.nombre || '',
      u: ev.usuario, uid: ev.uid || '', g: giftId, gn: ev.nombre || '', n: cantidad,
      m: parte, p: total, k: ids.length, o: origen, h: momento,
    }));
    for (const f of filas) guardado.tot[f.b] = redondear((guardado.tot[f.b] || 0) + f.m);
    if (!prueba && filas.length) {
      guardado.pend.push(...filas);
      if (guardado.pend.length > MAX_PENDIENTES) guardado.pend.splice(0, guardado.pend.length - MAX_PENDIENTES);
    }

    const anotacion: Anotacion = {
      id: filas[0]?.id || idNuevo(), hora: momento, usuario: ev.usuario, regalo: ev.nombre || giftId, cantidad, total,
      para: ids.map((id) => bailarinas.get(id)?.nombre || id), origen: ids.length ? origen : 'nadie',
    };
    ultimas = [anotacion, ...ultimas].slice(0, MAX_ULTIMAS);

    guardar();
    publicar();
    programarEnvio();
  }

  function alEvento(evento: EventoLive): void {
    if (evento.tipo === 'regalo') alRegalo(evento);
    else if (evento.tipo === 'chat') alChat(evento);
  }


  // ---------------------------------------------------------------------------
  // 5. Envío a Supabase
  // ---------------------------------------------------------------------------
  let espera: ReturnType<typeof setTimeout> | undefined;
  let enviando = false;
  let intento = 0;

  function programarEnvio(ms = ENVIO_MS): void {
    if (prueba || !registro || espera || enviando || !guardado.pend.length) return;
    espera = setTimeout(() => {
      espera = undefined;
      void enviar();
    }, ms);
  }

  async function enviar(): Promise<void> {
    if (enviando || !guardado.pend.length) return;
    enviando = true;
    const lote = guardado.pend.slice(0, LOTE);
    try {
      await mandar(registro, lote);
      const enviados = new Set(lote.map((f) => f.id));
      guardado.pend = guardado.pend.filter((f) => !enviados.has(f.id));
      intento = 0;
      error = '';
      guardar();
      enviando = false;
      publicar();
      programarEnvio(200);
    } catch (e) {
      enviando = false;
      error = (e as Error).message || 'No se pudo guardar en Supabase';
      console.warn(`[widget] Registro de bailarinas: ${error}. Se reintenta.`);
      const ms = REINTENTOS_MS[Math.min(intento, REINTENTOS_MS.length - 1)] ?? 60000;
      intento++;
      publicar();
      programarEnvio(ms);
    }
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig,
    alEvento,
  };
}
