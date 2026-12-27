// =============================================================================
// widgets/show/motor/controlador.ts — El motor del show dentro del widget (OBS o vista previa)
//
//   const [estado, control] = useMotor(crearControlShow);
//   useWidget({ alConfig: control.aplicarConfig, alEvento: control.alEvento });
//   useEffect(() => control.arrancar(), [control]);
//
// Une el motor (motor.ts, reglas puras) con el mundo:
//   - configuración y órdenes del panel (config.ts): el show empieza a la hora `sh`; cada orden
//     nueva se aplica una sola vez, a su hora (así OBS y la vista previa van iguales);
//   - eventos del LIVE (y de las pruebas del panel) → eventos del motor;
//   - el reloj: avanza cada 100 ms y publica lo que se pinta;
//   - guardado en este navegador (live-tools:show:<w>): una recarga de OBS sigue el mismo show;
//   - Liga de la semana: cada competencia cerrada (y la campeona) se anota en Supabase;
//   - Realtime: cada segundo manda lo que se ve al canal "show-<w>" (panel y pantalla de retorno;
//     la vista previa se lo manda a la página del panel);
//   - simulador de público, solo en la vista previa.
// Secciones: 1. Estado · 2. Control
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../../hooks/useMotor';
import { escribirGuardado, leerGuardado, prueba } from '../../../nucleo/juego';
import { mandarALiga, normalizarLiga, SIN_LIGA, type Liga } from '../../../nucleo/liga';
import { abrirCanalShow, nubeActiva, type CanalShow, type DatosLiga } from '../../../nucleo/nube';
import type { EventoLive } from '../../../tipos/eventos';
import { configDelMotor, inicioDe, nivelSimulador, ordenesDe, type ConfigShow, type NombreOrden } from './config';
import { Motor, type EstadoPublico, type ShowVista } from './motor';
import { faseActual } from './programa';
import { crearSimulador } from './simulador';
import type { Anotacion, EventoShow, Persona } from './tipos';


// -----------------------------------------------------------------------------
// 1. Estado
// -----------------------------------------------------------------------------

export const PASO_MS = 100;
/** Cada cuánto se guarda el show en este navegador. */
const GUARDAR_MS = 2000;
/** Cada cuánto se manda el estado por Realtime (y, sin cambios, cada cuánto se repite). */
const ENVIAR_MS = 1000;
const REPETIR_MS = 5000;
/** Lo que pasó hace más que esto no se anota en la liga (el widget se está poniendo al día). */
const VIEJO_MS = 60_000;

export interface EstadoShowWidget {
  publico: EstadoPublico;
  liga: Liga;
  widget: string;
}

/** Lo que se manda por Realtime: lo que se ve, sin lo que solo sirve para animar. */
export interface ShowEnVivo {
  ahora: number;
  show: ShowVista | null;
  unidos: number;
}

interface Guardado {
  inicio: number;
  /** Hasta dónde había avanzado el motor. */
  t: number;
  orden: number;
  uniones: Record<string, string>;
  show: unknown;
}

/** Las monedas que vale un regalo: el precio que manda TikTok, el del Buscador de regalos o 1. */
export function monedasDe(evento: { diamantes?: number; giftId?: string; cantidad?: number }, precios: Record<string, unknown>): number {
  const precio = Number(evento.diamantes) || Number(precios[String(evento.giftId ?? '')]) || 1;
  return precio * Math.max(1, Number(evento.cantidad) || 1);
}

/** Quien manda un evento del LIVE, como lo conoce el motor. */
export function personaDe(e: { usuario?: string; uid?: string; foto?: string; cuenta?: string }): Persona {
  const apodo = String(e.usuario || 'Alguien');
  const persona: Persona = { uid: e.uid ? String(e.uid) : `@${apodo}`, apodo };
  if (e.foto && (/^https:\/\//i.test(e.foto) || (prueba && e.foto.startsWith('data:image/')))) persona.foto = e.foto;
  if (e.cuenta) persona.usuario = e.cuenta;
  return persona;
}

/** Un evento del LIVE convertido para el motor (null = no le importa). */
export function eventoDelMotor(e: EventoLive, precios: Record<string, unknown>, ahora: number): EventoShow | null {
  if (e.tipo === 'chat') return { tipo: 'chat', persona: personaDe(e), texto: e.texto, t: ahora };
  if (e.tipo === 'regalo') {
    const unidades = Math.max(1, Number(e.cantidad) || 1);
    return { tipo: 'regalo', persona: personaDe(e), giftId: String(e.giftId), unidades, monedas: monedasDe(e, precios), t: ahora };
  }
  if (e.tipo === 'like') {
    // Los taps de ESTA persona (likeCount): el total de TikTok corrige al final (factor de entrega).
    const cantidad = Math.max(0, Math.round(Number(e.propios) || Number(e.cantidad) || 0));
    if (!cantidad) return null;
    const total = Number(e.total) || 0;
    return total > 0 ? { tipo: 'likes', persona: personaDe(e), cantidad, total, t: ahora } : { tipo: 'likes', persona: personaDe(e), cantidad, t: ahora };
  }
  return null;
}

/** Lo que se anota en la Liga de la semana por una competencia cerrada o la campeona. */
export function datosDeAnotacion(a: Anotacion): { ronda: number; datos: DatosLiga } | null {
  const base = Number(a.show) || 0;
  if (a.tipo === 'campeona') {
    return { ronda: base + 999, datos: { c: 'show', g: 0, e: [[[a.id], 0]], p: a.wins, x: 1, n: 'Campeona del show' } };
  }
  const r = a.resultado;
  const lados = r.enJuego.map((id) => [[id], Math.round((r.monedas[id] ?? 0) * 100) / 100] as [string[], number]);
  if (!lados.length) return null;
  const g = r.ganadora ? r.enJuego.indexOf(r.ganadora) : -1;
  const nombre = r.juego === 'taps' ? 'Ronda de taps'
    : r.juego === 'remontada' ? 'Remontada'
      : r.juego === 'repechaje' ? 'Repechaje'
        : r.final ? 'FINAL' : `Ronda ${r.n}`;
  return { ronda: base + r.ronda, datos: { c: 'show', g, e: lados, p: g >= 0 ? (r.wins[r.ganadora ?? ''] ?? 0) : 0, n: nombre } };
}


// -----------------------------------------------------------------------------
// 2. Control
// -----------------------------------------------------------------------------

export interface ControlShow extends Observable<EstadoShowWidget> {
  aplicarConfig(cfg: ConfigShow): void;
  alEvento(e: EventoLive): void;
  /** Echa a andar el reloj (y el guardado, el canal y el simulador). Devuelve cómo detenerlo. */
  arrancar(): () => void;
  /** Avanza a la hora `ahora` (lo usa el reloj; también las pruebas). */
  paso(ahora?: number): void;
  /** El motor (para las pruebas). */
  readonly motor: Motor;
}

export function crearControlShow(): ControlShow {
  const motor = new Motor();
  let liga: Liga = SIN_LIGA;
  let widget = '';
  let clave = '';
  let precios: Record<string, unknown> = {};
  let nivelSim = 0;
  let inicio = 0; // la `sh` que ya se aplicó
  let ultimaOrden = 0; // la hora de la última orden aplicada
  let hora = 0; // hasta dónde avanzó el motor
  let cargado = false;
  let guardadoEn = 0;
  let firmaGuardada = '';
  let canal: CanalShow | null = null;
  let pidiendoCanal = false;
  let enviadoEn = 0;
  let firmaEnviada = '';
  const simulador = prueba ? crearSimulador() : null;
  let bloqueSim = 0;

  const estado = crearEstadoObservable<EstadoShowWidget>({ publico: motor.publico(Date.now()), liga, widget });

  motor.anotar = (a) => {
    if (Date.now() - a.hora > VIEJO_MS) return; // poniéndose al día: eso ya se anotó (o no se jugó aquí)
    const anotacion = datosDeAnotacion(a);
    if (anotacion) mandarALiga(liga, widget, anotacion.ronda, anotacion.datos);
  };

  const avanzar = (ahora: number): void => {
    hora = Math.max(hora, ahora);
    motor.tick(hora);
  };

  function publicar(ahora = Date.now()): void {
    estado.fijar({ publico: motor.publico(Math.max(ahora, hora)), liga, widget });
  }

  function ordenar(c: NombreOrden, id: string | undefined, t: number): void {
    const cuando = Math.max(t, hora);
    avanzar(cuando);
    switch (c) {
      case 'pausar': motor.pausar(cuando); break;
      case 'reanudar': motor.reanudar(cuando); break;
      case 'saltar': motor.saltarFase(cuando); break;
      case 'terminarRonda': motor.terminarRonda(cuando); break;
      case 'asientos': motor.abrirAsientos(cuando); break;
      case 'eliminar': if (id) motor.eliminar(id, cuando); break;
      case 'deshacer': if (id) motor.deshacerEliminacion(id, cuando); break;
      case 'repechaje': if (id) motor.repechajeManual(id, cuando); break;
      case 'borrarUniones': motor.borrarUniones(); break;
    }
  }

  /** Lo guardado de este widget (la primera vez que llega su configuración). */
  function restaurar(sh: number): void {
    const g = leerGuardado<Guardado>(clave);
    if (!g) return;
    if (g.uniones && typeof g.uniones === 'object') motor.uniones = { ...g.uniones };
    ultimaOrden = Math.max(0, Number(g.orden) || 0);
    if (sh > 0 && Number(g.inicio) === sh && g.show) {
      motor.importarShow(g.show);
      if (motor.show) {
        inicio = sh;
        hora = Math.max(hora, sh, Number(g.t) || 0);
      }
    }
  }

  function guardar(ahora: number, forzar = false): void {
    if (prueba || !clave || (!forzar && ahora - guardadoEn < GUARDAR_MS)) return;
    guardadoEn = ahora;
    const datos: Guardado = { inicio, t: hora, orden: ultimaOrden, uniones: motor.uniones, show: motor.exportarShow() };
    const firma = JSON.stringify(datos);
    if (firma === firmaGuardada) return;
    firmaGuardada = firma;
    escribirGuardado(clave, datos);
  }

  /**
   * Lo que se ve, cada segundo (si cambió; si no, cada 5 s): en OBS, al canal "show-<w>" de
   * Realtime; en la vista previa, a la página del panel (postMessage { tipo: 'show', datos }).
   */
  function enviar(ahora: number): void {
    const aPanel = prueba && window.parent !== window;
    if (!aPanel) {
      if (prueba || !widget || !nubeActiva()) return;
      if (!canal) {
        if (!pidiendoCanal) {
          pidiendoCanal = true;
          abrirCanalShow(widget).then((c) => { canal = c; }).catch(() => { pidiendoCanal = false; });
        }
        return;
      }
    }
    if (ahora - enviadoEn < ENVIAR_MS) return;
    const { show, unidos } = motor.publico(ahora);
    const datos: ShowEnVivo = { ahora, show: show ? { ...show, flotantes: [] } : null, unidos };
    const firma = JSON.stringify(datos, (k, v: unknown) => (k === 'ahora' || k === 'restante' || k === 'transcurrido' ? undefined : v));
    if (firma === firmaEnviada && ahora - enviadoEn < REPETIR_MS) return;
    firmaEnviada = firma;
    enviadoEn = ahora;
    if (aPanel) window.parent.postMessage({ tipo: 'show', datos }, location.origin);
    else canal?.enviar(datos);
  }

  function simular(ahora: number): void {
    if (!simulador || !nivelSim) return;
    const s = motor.show;
    if (!s || s.terminado) return;
    const fa = faseActual(s.programa, ahora);
    if (fa.fase.ronda !== bloqueSim) {
      bloqueSim = fa.fase.ronda;
      simulador.barajar(); // cada ronda, los fans se reparten distinto
    }
    const eventos = simulador.paso(ahora, nivelSim, {
      fase: fa.fase.tipo,
      activas: s.bailarinas.filter((b) => s.activas.includes(b.id)).map((b) => b.numero),
      comodines: motor.config.comodines.map((c) => c.g),
      pf: motor.config.pronostico.activo ? motor.config.pronostico.pf : null,
    });
    for (const e of eventos) {
      const ev = eventoDelMotor(e, precios, ahora);
      if (ev) motor.evento(ev, ahora);
    }
  }

  function paso(ahora = Date.now()): void {
    simular(ahora);
    avanzar(ahora);
    publicar(ahora);
    guardar(ahora);
    enviar(ahora);
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    motor,

    aplicarConfig(cfg) {
      const ahora = Date.now();
      widget = String(cfg.w || '');
      liga = normalizarLiga(cfg);
      precios = cfg.pr && typeof cfg.pr === 'object' ? cfg.pr : {};
      nivelSim = prueba ? nivelSimulador(cfg.si) : 0;
      motor.configurar(configDelMotor(cfg));
      const sh = inicioDe(cfg.sh);
      if (!cargado) {
        cargado = true;
        clave = `live-tools:show:${widget || 'url'}`;
        restaurar(sh);
      }
      const ordenes = ordenesDe(cfg.o).filter(([t]) => t > ultimaOrden);

      if (sh !== inicio || (sh > 0 && motor.show?.id !== String(sh))) {
        if (!sh) {
          motor.terminarShow();
        } else {
          // Show nuevo (o uno que empezó mientras este widget estaba cerrado): se pone al día
          // aplicando sus órdenes en orden, cada una a su hora.
          hora = sh;
          motor.iniciarShow(sh, sh);
        }
        inicio = sh;
      }
      for (const [t, c, id] of ordenes) {
        if (sh > 0 && t < sh && c !== 'borrarUniones') continue; // de un show anterior
        ordenar(c, id, t);
      }
      if (ordenes.length) ultimaOrden = Math.max(ultimaOrden, ...ordenes.map(([t]) => t));
      avanzar(ahora);
      publicar(ahora);
      guardar(ahora, true);
    },

    alEvento(e) {
      const ahora = Math.max(Date.now(), hora);
      const ev = eventoDelMotor(e, precios, ahora);
      if (!ev) return;
      hora = ahora;
      motor.evento(ev, ahora);
      publicar(ahora);
    },

    paso,

    arrancar() {
      const intervalo = setInterval(() => paso(), PASO_MS);
      return () => {
        clearInterval(intervalo);
        guardar(Date.now(), true);
        canal?.cerrar();
        canal = null;
        pidiendoCanal = false;
      };
    },
  };
}
