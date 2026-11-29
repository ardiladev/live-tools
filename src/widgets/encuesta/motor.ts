// =============================================================================
// widgets/encuesta/motor.ts — Reglas del widget "Encuesta, trivia y sorteo" (sin React)
//
// Encuesta y trivia: el chat vota escribiendo la letra de una opción (o su número, o su texto;
// se usa equipoPorChat de src/nucleo/conteo.ts, que ignora mayúsculas, tildes y emojis). Los
// votos solo cuentan con el reloj en marcha (y los 3 s de gracia). Una persona = un voto: en la
// encuesta, con `cv`, puede cambiarlo (vale el último); en la trivia vale el primero. Con `vr`,
// cada `vr` monedas en regalos de quien ya votó suman un voto más a su opción.
// Sorteo: con las inscripciones abiertas, entra quien escribe la palabra clave o envía el
// regalo elegido (una vez por persona); con `tb`, cada `tb` monedas en regalos le dan un boleto
// más. Cada «Sortear» nuevo (`sr`) elige un ganador al azar entre los boletos, con una semilla
// sacada de `sr`: la vista previa y OBS eligen al mismo.
// Todo se guarda en live-tools:encuesta:<w> (una recarga de OBS no pierde nada); `ro` nueva = 0.
// Secciones: 1. Estado · 2. Cuentas · 3. Motor
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { equipoPorChat, palabraClave } from '../../nucleo/conteo';
import { escribirGuardado, leerGuardado, prueba as modoPrueba, relojCuenta } from '../../nucleo/juego';
import { sonar } from '../../nucleo/sonido';
import type { EventoLive } from '../../tipos/eventos';
import { LETRAS, normalizarEncuesta, type AjustesEncuestaWidget, type ConfigEncuesta } from './config';

export const CLAVE_ENCUESTA = 'live-tools:encuesta:';
export const MAX_PERSONAS_ENCUESTA = 5000;
export const MAX_ACIERTOS = 5;


// -----------------------------------------------------------------------------
// 1. Estado
// -----------------------------------------------------------------------------

/** Una persona: su voto (o -1) y lo que regaló. En el sorteo, `opcion` es 0 si está inscrita. */
export interface Persona {
  id: string;
  nombre: string;
  opcion: number;
  monedas: number;
  /** Orden en que votó o se inscribió (para «acertaron primero»). */
  orden: number;
}

export interface Ganador {
  nombre: string;
  boletos: number;
  /** El `sr` que lo eligió. */
  sorteo: number;
  /** true = se eligió con el widget abierto (se anima); false = venía guardado. */
  animar: boolean;
}

export interface EstadoEncuesta {
  ajustes: AjustesEncuestaWidget;
  personas: Persona[];
  ganador: Ganador | null;
  /** «Ana votó B», «Luis entró al sorteo» (con `clave` para reiniciar su animación). */
  aviso: { texto: string; clave: number } | null;
}

export interface MotorEncuesta extends Observable<EstadoEncuesta> {
  aplicarConfig(cfg: ConfigEncuesta): void;
  alEvento(evento: EventoLive): void;
}


// -----------------------------------------------------------------------------
// 2. Cuentas (puras)
// -----------------------------------------------------------------------------

/** Cuántos votos vale una persona: 1 más uno por cada `monedasPorVoto` monedas. */
export const pesoVoto = (p: Persona, monedasPorVoto: number): number =>
  1 + (monedasPorVoto > 0 ? Math.floor(p.monedas / monedasPorVoto) : 0);

/** Los votos de cada opción. */
export function votosDe(e: Pick<EstadoEncuesta, 'personas' | 'ajustes'>): number[] {
  const votos = e.ajustes.opciones.map(() => 0);
  for (const p of e.personas) if (p.opcion >= 0 && p.opcion < votos.length) votos[p.opcion] = (votos[p.opcion] ?? 0) + pesoVoto(p, e.ajustes.monedasPorVoto);
  return votos;
}

/** Quienes acertaron en la trivia, en el orden en que respondieron. */
export const acertaron = (e: Pick<EstadoEncuesta, 'personas' | 'ajustes'>): Persona[] =>
  (e.ajustes.correcta < 0 ? [] : e.personas.filter((p) => p.opcion === e.ajustes.correcta).sort((a, b) => a.orden - b.orden));

/** Boletos de una persona en el sorteo: 1 más uno por cada `monedasPorBoleto` monedas. */
export const boletosDe = (p: Persona, monedasPorBoleto: number): number =>
  1 + (monedasPorBoleto > 0 ? Math.floor(p.monedas / monedasPorBoleto) : 0);

/** Números al azar repetibles a partir de una semilla (mulberry32). */
export function azarCon(semilla: number): () => number {
  let a = Math.floor(Math.abs(semilla)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** El ganador del sorteo `sorteo` entre los inscritos (con sus boletos), o null si no hay nadie. */
export function elegirGanador(personas: readonly Persona[], monedasPorBoleto: number, sorteo: number): Persona | null {
  const inscritas = personas.filter((p) => p.opcion >= 0);
  const total = inscritas.reduce((s, p) => s + boletosDe(p, monedasPorBoleto), 0);
  if (!total) return null;
  let boleto = Math.floor(azarCon(sorteo)() * total);
  for (const p of inscritas) {
    boleto -= boletosDe(p, monedasPorBoleto);
    if (boleto < 0) return p;
  }
  return inscritas[inscritas.length - 1] ?? null;
}


// -----------------------------------------------------------------------------
// 3. Motor
// -----------------------------------------------------------------------------

interface Guardado {
  ro: number;
  p: Persona[];
  g: Ganador | null;
}

export function crearMotorEncuesta({ prueba = modoPrueba, ahora = Date.now }: { prueba?: boolean; ahora?: () => number } = {}): MotorEncuesta {
  const estado = crearEstadoObservable<EstadoEncuesta>({ ajustes: normalizarEncuesta({}), personas: [], ganador: null, aviso: null });
  let clave = '';
  let ronda: number | null = null;
  let ultimoSorteo: number | null = null;
  let siguienteAviso = 1;
  let siguienteOrden = 1;

  const guardar = (e: EstadoEncuesta): void => escribirGuardado(clave, { ro: ronda ?? 0, p: e.personas, g: e.ganador } satisfies Guardado);

  function aplicarConfig(cfg: ConfigEncuesta): void {
    const ajustes = normalizarEncuesta(cfg);
    clave = `${CLAVE_ENCUESTA}${cfg.w || 'url'}`;
    let e: EstadoEncuesta = { ...estado.obtener(), ajustes };
    if (ajustes.ronda !== ronda) {
      // Ronda nueva (o el primer arranque): lo guardado de ESTA ronda, o todo en 0.
      ronda = ajustes.ronda;
      const g = leerGuardado<Guardado>(clave);
      const deEsta = g?.ro === ronda;
      const personas = deEsta && Array.isArray(g.p) ? g.p.slice(-MAX_PERSONAS_ENCUESTA) : [];
      siguienteOrden = personas.reduce((m, p) => Math.max(m, Number(p.orden) || 0), 0) + 1;
      e = { ...e, personas, ganador: deEsta && g.g ? { ...g.g, animar: false } : null, aviso: null };
      // El sorteo que ya se hizo no se repite al recargar: se toma como visto.
      ultimoSorteo = deEsta && g.g ? g.g.sorteo : (ultimoSorteo === null ? ajustes.sortear : ultimoSorteo);
    }
    // «Sortear» nuevo del panel.
    if (ajustes.modo === 'sorteo' && ajustes.sortear && ajustes.sortear !== ultimoSorteo) {
      ultimoSorteo = ajustes.sortear;
      const p = elegirGanador(e.personas, ajustes.monedasPorBoleto, ajustes.sortear);
      e = { ...e, ganador: p ? { nombre: p.nombre, boletos: boletosDe(p, ajustes.monedasPorBoleto), sorteo: ajustes.sortear, animar: true } : null };
      if (!p) e = { ...e, aviso: { texto: 'Nadie se inscribió todavía', clave: siguienteAviso++ } };
    }
    if (ultimoSorteo === null) ultimoSorteo = ajustes.sortear;
    guardar(e);
    estado.fijar(e);
  }

  /** ¿Cuentan ahora los votos o las inscripciones? */
  function abierto(e: EstadoEncuesta): boolean {
    if (e.ajustes.modo === 'sorteo') return e.ajustes.abierto && !e.ganador;
    return prueba || relojCuenta(e.ajustes.reloj, ahora());
  }

  function persona(e: EstadoEncuesta, id: string): Persona | undefined {
    return e.personas.find((p) => p.id === id);
  }

  function conPersona(e: EstadoEncuesta, nueva: Persona): Persona[] {
    const lista = e.personas.filter((p) => p.id !== nueva.id);
    lista.push(nueva);
    return lista.slice(-MAX_PERSONAS_ENCUESTA);
  }

  function alChat(e: EstadoEncuesta, id: string, nombre: string, texto: string): void {
    const a = e.ajustes;
    if (a.modo === 'sorteo') {
      if (!a.palabra || persona(e, id)?.opcion === 0) return;
      const clavePalabra = palabraClave(a.palabra);
      const mensaje = palabraClave(texto);
      if (!clavePalabra || !(mensaje === clavePalabra || mensaje.startsWith(`${clavePalabra} `))) return;
      inscribir(e, id, nombre);
      return;
    }
    const palabras = a.opciones.map((o, i) => [LETRAS[i] ?? '', String(i + 1), o]);
    const opcion = equipoPorChat(texto, palabras);
    if (opcion < 0) return;
    const antes = persona(e, id);
    // Trivia: vale la primera respuesta. Encuesta: con `cv`, la última.
    if (antes && antes.opcion >= 0 && (a.modo === 'trivia' || !a.cambiarVoto || antes.opcion === opcion)) return;
    const p: Persona = { id, nombre, opcion, monedas: antes?.monedas ?? 0, orden: antes && antes.opcion >= 0 ? antes.orden : siguienteOrden++ };
    const nuevo = { ...e, personas: conPersona(e, p), aviso: { texto: `${nombre} votó ${LETRAS[opcion]}`, clave: siguienteAviso++ } };
    if (a.sonido) sonar({ frecuencia: 740 + opcion * 60, duracion: 0.08, volumen: 0.05, onda: 'triangle', subida: 1 });
    guardar(nuevo);
    estado.fijar(nuevo);
  }

  function inscribir(e: EstadoEncuesta, id: string, nombre: string, monedas = 0): void {
    const antes = persona(e, id);
    const p: Persona = { id, nombre, opcion: 0, monedas: (antes?.monedas ?? 0) + monedas, orden: antes?.orden ?? siguienteOrden++ };
    const nuevo = { ...e, personas: conPersona(e, p), aviso: antes?.opcion === 0 ? e.aviso : { texto: `${nombre} entró al sorteo`, clave: siguienteAviso++ } };
    if (e.ajustes.sonido && antes?.opcion !== 0) sonar({ frecuencia: 880, duracion: 0.1, volumen: 0.06, onda: 'triangle', subida: 1.2 });
    guardar(nuevo);
    estado.fijar(nuevo);
  }

  function alRegalo(e: EstadoEncuesta, id: string, nombre: string, giftId: string, monedas: number): void {
    const a = e.ajustes;
    if (a.modo === 'sorteo') {
      const entra = a.regalo === '*' || (a.regalo !== '' && a.regalo === giftId);
      // Entra con el regalo elegido; quien ya está inscrito suma monedas (boletos extra, si los hay).
      if (entra || persona(e, id)?.opcion === 0) inscribir(e, id, nombre, monedas);
      return;
    }
    // Encuesta: los regalos de quien ya votó suman votos a su opción.
    if (a.modo !== 'encuesta' || a.monedasPorVoto <= 0) return;
    const antes = persona(e, id);
    if (!antes || antes.opcion < 0) return;
    const nuevo = { ...e, personas: conPersona(e, { ...antes, monedas: antes.monedas + monedas }) };
    guardar(nuevo);
    estado.fijar(nuevo);
  }

  function alEvento(evento: EventoLive): void {
    const e = estado.obtener();
    if (!abierto(e)) return;
    if (evento.tipo === 'chat') {
      const id = evento.uid ? `u:${evento.uid}` : `n:${evento.usuario.trim().toLowerCase()}`;
      alChat(e, id, evento.usuario || 'Alguien', evento.texto);
    } else if (evento.tipo === 'regalo') {
      const id = evento.uid ? `u:${evento.uid}` : `n:${evento.usuario.trim().toLowerCase()}`;
      const precio = Number(evento.diamantes) > 0 ? Number(evento.diamantes) : Number(e.ajustes.precios[String(evento.giftId)]) || 1;
      alRegalo(e, id, evento.usuario || 'Alguien', String(evento.giftId), precio * Math.max(1, Number(evento.cantidad) || 1));
    }
  }

  return { obtener: estado.obtener, suscribir: estado.suscribir, aplicarConfig, alEvento };
}
