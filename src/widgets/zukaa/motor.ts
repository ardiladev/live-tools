// =============================================================================
// widgets/zukaa/motor.ts — Reglas de «Zukaa» (sin React)
//
// Tres momentos con las mismas bailarinas:
//   Batalla PK     → de 2 a 8. Quien escribe el número de una se une a ella (con la ronda en curso) y,
//                    desde ahí, cualquier regalo suyo le suma. Solo suma con el reloj en marcha (+ 3 s).
//   Rotación       → una al frente por turno (src/nucleo/turnos.ts). TODO lo que llega es para ella,
//                    sin tener que unirse. Se vota escribiendo su número o «voto»: un voto por
//                    persona y turno, que vale `pv` puntos.
//   Clasificación  → lo que cada una suma en la noche (batallas + rotaciones), sus batallas ganadas y
//                    quiénes más apoyan. `no` nueva = todo en 0.
// Si hay una rotación en marcha, lo que llega es de la rotación: nunca suma en los dos sitios.
//
// Se guarda en live-tools:zukaa:<w>, así una recarga de OBS no pierde nada.
// Secciones: 1. Estado · 2. Cálculos puros · 3. Motor
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import {
  cuentanLikes, cuentanRegalos, multiplicador, normalizarConteo, palabraClave, puntosDeLikes, type Conteo, type HoraFeliz,
} from '../../nucleo/conteo';
import { normalizarFinal, type Final } from '../../nucleo/final';
import { enGracia, escribirGuardado, GRACIA_MS, leerGuardado, prueba as modoPrueba, relojCuenta, urlSegura } from '../../nucleo/juego';
import { ganadorDe, normalizarLiga, SIN_LIGA, type Liga } from '../../nucleo/liga';
import { equipoPorNumero, rondaEnCurso } from '../../nucleo/numeros';
import { sonar } from '../../nucleo/sonido';
import { bailarinaAlFrente, leerTurno, type LecturaTurno, type RotacionConfig } from '../../nucleo/turnos';
import type { EventoChat, EventoLike, EventoLive, EventoRegalo } from '../../tipos/eventos';
import type { LecturaReloj, RelojRonda } from '../../tipos/reloj';
import { normalizarBailarinas, PUNTOS_VOTO, vistaDe, type BailarinaZukaa, type ConfigZukaa, type VistaZukaa } from './config';

export const CLAVE_ZUKAA = 'live-tools:zukaa:';
export const MAX_PERSONAS = 5000;
export const MAX_FANS = 300;       // personas que se recuerdan para «quienes más apoyan»
export const REGALO_GRANDE = 100;  // desde cuántos puntos un regalo hace temblar la pantalla
const AVISO_FINAL_S = 5;
const MAX_SUMAS = 12;


// -----------------------------------------------------------------------------
// 1. Estado
// -----------------------------------------------------------------------------

/** Lo que lleva una bailarina en la noche. */
export interface TotalNoche {
  pk: number;
  solo: number;
  votos: number;
  victorias: number;
}
export interface PuntosTurno { puntos: number; votos: number }
export interface Fan { nombre: string; foto: string; monedas: number }
export interface SumaZukaa { id: number; bailarina: string; texto: string; grande: boolean }
type PorId<T> = Record<string, T>;

export interface EstadoZukaa {
  titulo: string;
  vista: VistaZukaa;
  autoTabla: boolean;
  bailarinas: BailarinaZukaa[];
  reloj: RelojRonda;
  ronda: number;
  rotacion: RotacionConfig;
  /** Puntos de la batalla de ahora. */
  puntos: PorId<number>;
  /** Puntos y votos de la rotación de ahora. */
  turnos: PorId<PuntosTurno>;
  noche: PorId<TotalNoche>;
  fans: Fan[];
  verFans: boolean;
  puntosVoto: number;
  sumas: SumaZukaa[];
  /** Por bailarina: cuántas veces sumó (repite el golpe y las chispas). */
  golpes: PorId<number>;
  /** El último cambio de líder en la batalla (`n` sube con cada uno). */
  lider: { n: number; id: string };
  /** Sube con cada regalo grande. */
  temblor: number;
  animar: boolean;
  sonido: boolean;
  final: Final;
  widget: string;
  liga: Liga;
}

export interface MotorZukaa extends Observable<EstadoZukaa> {
  aplicarConfig(cfg: ConfigZukaa): void;
  alEvento(evento: EventoLive): void;
  quitarSuma(id: number): void;
  /** Con cada tic del reloj: sonidos y cierre de la batalla. */
  alPintarReloj(pk: LecturaReloj, turno: LecturaTurno): void;
}

interface Guardado {
  no: number;
  noche: PorId<TotalNoche>;
  fans: [string, Fan][];
  ro: number;
  p: PorId<number>;
  per: [string, string][];
  /** Última ronda PK ya contada como victoria. */
  ce: number;
  rs: number;
  tu: PorId<PuntosTurno>;
  /** Quién votó ya, por bailarina. */
  vo: PorId<string[]>;
}


// -----------------------------------------------------------------------------
// 2. Cálculos puros
// -----------------------------------------------------------------------------

const VACIO: TotalNoche = { pk: 0, solo: 0, votos: 0, victorias: 0 };

export interface FilaTabla extends TotalNoche {
  id: string;
  total: number;
  /** Con los mismos puntos y victorias, comparten puesto. */
  puesto: number;
}

/** La clasificación de la noche: puntos, luego batallas ganadas y luego el orden de siempre. */
export function tablaDe(bailarinas: readonly Pick<BailarinaZukaa, 'id'>[], noche: PorId<TotalNoche>): FilaTabla[] {
  const filas = bailarinas.map(({ id }) => {
    const t = noche[id] ?? VACIO;
    return { ...t, id, total: t.pk + t.solo, puesto: 0 };
  }).sort((a, b) => b.total - a.total || b.victorias - a.victorias);
  filas.forEach((f, i) => {
    const antes = filas[i - 1];
    f.puesto = antes && antes.total === f.total && antes.victorias === f.victorias ? antes.puesto : i + 1;
  });
  return filas;
}

/** Quién va ganando ('' = nadie: en 0 o con empate arriba). */
export function liderDe(bailarinas: readonly Pick<BailarinaZukaa, 'id'>[], puntos: PorId<number>): string {
  return bailarinas[ganadorDe(bailarinas.map((b) => puntos[b.id] ?? 0))]?.id ?? '';
}

/** Qué parte de la barra ocupa cada una (%): todas conservan un pedazo y el resto se reparte por puntos. */
export function anchosDe(puntos: readonly number[]): number[] {
  const n = puntos.length;
  if (!n) return [];
  const minimo = Math.min(14, 50 / n);
  const total = puntos.reduce((a, b) => a + b, 0);
  return puntos.map((p) => minimo + (total ? p / total : 1 / n) * (100 - n * minimo));
}

/** Cuánto se queda el resultado en pantalla antes de pasar a la clasificación. */
const VER_GANADORA_MS = 9000;
const VER_CASTIGO_MS = 18000;
const VER_ROTACION_MS = 9000;

/** Lo que toca mostrar ahora: lo elegido en el panel o, al terminar, la clasificación. */
export function vistaAhora(
  e: Pick<EstadoZukaa, 'vista' | 'autoTabla' | 'reloj' | 'final'>, pk: LecturaReloj, turno: LecturaTurno, ahora: number = Date.now(),
): VistaZukaa {
  if (!e.autoTabla) return e.vista;
  if (e.vista === 'pk' && pk.estado === 'fin') {
    const espera = GRACIA_MS + (e.final.castigos.length ? VER_CASTIGO_MS : VER_GANADORA_MS);
    return ahora - (Number(e.reloj.fin) || 0) >= espera ? 'tabla' : 'pk';
  }
  if (e.vista === 'solo' && turno.fase === 'fin') return ahora - turno.fin >= VER_ROTACION_MS ? 'tabla' : 'solo';
  return e.vista;
}


// -----------------------------------------------------------------------------
// 3. Motor
// -----------------------------------------------------------------------------

const objeto = <T,>(x: unknown): PorId<T> => (x && typeof x === 'object' && !Array.isArray(x) ? { ...(x as PorId<T>) } : {});

export function crearMotorZukaa({ prueba = modoPrueba }: { prueba?: boolean } = {}): MotorZukaa {
  const estado = crearEstadoObservable<EstadoZukaa>({
    titulo: '', vista: 'pk', autoTabla: true, bailarinas: [], reloj: { e: 'listo', d: 180 }, ronda: 0, rotacion: {},
    puntos: {}, turnos: {}, noche: {}, fans: [], verFans: true, puntosVoto: PUNTOS_VOTO, sumas: [], golpes: {},
    lider: { n: 0, id: '' }, temblor: 0, animar: false, sonido: true, final: normalizarFinal(undefined), widget: '', liga: SIN_LIGA,
  });
  let conteo: Conteo = normalizarConteo(undefined);
  let horaFeliz: HoraFeliz | undefined;
  let precios: Record<string, unknown> = {};
  let clave = '';
  let noche = 0;
  let rondaSolo = 0;
  let cerrada = -1;
  let personas = new Map<string, string>();   // batalla: persona → id de la bailarina
  let fans = new Map<string, Fan>();
  let votantes: PorId<string[]> = {};
  let restoLikes: PorId<number> = {};
  let siguiente = 1;
  let pkAntes: LecturaReloj['estado'] | null = null;
  let turnoAntes = '';
  let ultimoTic = '';

  function guardar(): void {
    const e = estado.obtener();
    escribirGuardado(clave, {
      no: noche, noche: e.noche, fans: [...fans], ro: e.ronda, p: e.puntos, per: [...personas], ce: cerrada,
      rs: rondaSolo, tu: e.turnos, vo: votantes,
    } satisfies Guardado);
  }

  const mejoresFans = (): Fan[] => [...fans.values()].sort((a, b) => b.monedas - a.monedas).slice(0, 5);

  function aplicarConfig(cfg: ConfigZukaa): void {
    const claveNueva = `${CLAVE_ZUKAA}${cfg.w || 'url'}`;
    const ronda = Number(cfg.ro) || 0;
    const rs = Number(cfg.so?.ro) || 0;
    const no = Number(cfg.no) || 0;
    const antes = estado.obtener();
    let { puntos, turnos, noche: totales, sumas, lider } = antes;

    if (claveNueva !== clave) {
      // Primera configuración: se retoma lo guardado de la misma noche, ronda y rotación.
      clave = claveNueva;
      const g = leerGuardado<Guardado>(clave);
      const misma = g?.no === no;
      noche = no;
      totales = misma ? objeto<TotalNoche>(g.noche) : {};
      fans = new Map(misma && Array.isArray(g.fans) ? g.fans : []);
      const mismaRonda = g?.ro === ronda;
      puntos = mismaRonda ? objeto<number>(g.p) : {};
      personas = new Map(mismaRonda && Array.isArray(g.per) ? g.per : []);
      cerrada = Number(g?.ce ?? -1);
      rondaSolo = rs;
      const mismaRotacion = g?.rs === rs;
      turnos = mismaRotacion ? objeto<PuntosTurno>(g.tu) : {};
      votantes = mismaRotacion ? objeto<string[]>(g.vo) : {};
    } else {
      if (no !== noche) {
        noche = no;
        totales = {};
        fans = new Map();
      }
      if (ronda !== antes.ronda) {
        puntos = {};
        sumas = [];
        personas = new Map();
        restoLikes = {};
        lider = { ...lider, id: '' };
      }
      if (rs !== rondaSolo) {
        rondaSolo = rs;
        turnos = {};
        sumas = [];
        votantes = {};
        restoLikes = {};
      }
    }
    conteo = normalizarConteo(cfg);
    horaFeliz = cfg.hf;
    precios = objeto(cfg.pr);
    const bailarinas = normalizarBailarinas(cfg.b);
    const { ro: _ro, ...rotacion } = cfg.so ?? {};
    estado.fijar({
      ...antes,
      titulo: String(cfg.ti ?? '').trim().slice(0, 40),
      vista: vistaDe(cfg.vi),
      autoTabla: cfg.at !== 0,
      bailarinas,
      reloj: cfg.t && typeof cfg.t === 'object' ? cfg.t : { e: 'listo', d: 180 },
      ronda,
      rotacion: { ...rotacion, o: Array.isArray(rotacion.o) ? rotacion.o.map(String) : [] },
      puntos, turnos, noche: totales, sumas, lider,
      fans: mejoresFans(),
      verFans: cfg.tf !== 0,
      puntosVoto: Math.max(0, Math.round(Number(cfg.pv ?? PUNTOS_VOTO) || 0)),
      animar: false,
      sonido: cfg.s !== 0,
      final: normalizarFinal(cfg),
      widget: String(cfg.w || ''),
      liga: normalizarLiga(cfg),
    });
    guardar();
  }

  const claveDe = (ev: { uid?: string; usuario?: string }): string => String(ev.uid || ev.usuario || '');

  /** Quién está al frente recibiendo ('' = no hay rotación en marcha). En la vista previa, aunque no haya empezado. */
  function alFrente(e: EstadoZukaa): string {
    const id = bailarinaAlFrente(e.rotacion);
    if (id || !prueba || e.vista !== 'solo') return id;
    return e.rotacion.o?.[leerTurno(e.rotacion).turno] ?? '';
  }

  /** A quién le suma lo que manda esta persona, y en qué parte. */
  function destinoDe(e: EstadoZukaa, persona: string): { id: string; parte: 'pk' | 'solo' } | null {
    const frente = alFrente(e);
    if (frente) return { id: frente, parte: 'solo' };
    const id = personas.get(persona);
    return id && (prueba || relojCuenta(e.reloj)) && e.bailarinas.some((b) => b.id === id) ? { id, parte: 'pk' } : null;
  }

  function sumar({ id, parte }: { id: string; parte: 'pk' | 'solo' }, suma: number, votos = 0): void {
    const e = estado.obtener();
    if (suma <= 0 && !votos) return;
    const grande = suma >= REGALO_GRANDE;
    const de = e.noche[id] ?? VACIO;
    const puntos = parte === 'pk' ? { ...e.puntos, [id]: (e.puntos[id] ?? 0) + suma } : e.puntos;
    const turno = e.turnos[id] ?? { puntos: 0, votos: 0 };
    const liderNuevo = liderDe(e.bailarinas, puntos);
    const cambia = parte === 'pk' && liderNuevo !== '' && liderNuevo !== e.lider.id;
    estado.fijar({
      ...e,
      puntos,
      turnos: parte === 'solo' ? { ...e.turnos, [id]: { puntos: turno.puntos + suma, votos: turno.votos + votos } } : e.turnos,
      noche: { ...e.noche, [id]: { ...de, [parte]: de[parte] + suma, votos: de.votos + votos } },
      fans: mejoresFans(),
      sumas: [...e.sumas, { id: siguiente++, bailarina: id, texto: votos ? '+1 voto' : `+${suma.toLocaleString('es-CO')}`, grande }].slice(-MAX_SUMAS),
      golpes: { ...e.golpes, [id]: (e.golpes[id] ?? 0) + 1 },
      lider: cambia ? { n: e.lider.n + 1, id: liderNuevo } : e.lider,
      temblor: e.temblor + (grande ? 1 : 0),
      animar: true,
    });
    guardar();
    if (!e.sonido) return;
    if (cambia) sonar({ frecuencia: 660, duracion: 0.35 });
    else if (grande) sonar({ frecuencia: 392, duracion: 0.6, subida: 2 });
    else if (votos) sonar({ frecuencia: 880, duracion: 0.12, volumen: 0.06 });
  }

  function alRegalo(ev: EventoRegalo): void {
    const e = estado.obtener();
    const persona = claveDe(ev);
    const destino = destinoDe(e, persona);
    if (!destino || !cuentanRegalos(conteo)) return;
    const precio = Number(ev.diamantes) || Number(precios[String(ev.giftId ?? '')]) || 1;
    const monedas = precio * Math.max(1, Number(ev.cantidad) || 1);
    if (persona) {
      const fan = fans.get(persona);
      fans.set(persona, {
        nombre: ev.usuario || fan?.nombre || '', foto: urlSegura(ev.foto) || fan?.foto || '', monedas: (fan?.monedas ?? 0) + monedas,
      });
      if (fans.size > MAX_FANS) {
        // Se olvida a quien menos ha dado (nunca a quien acaba de regalar: si no, no podría subir).
        let menor = '';
        for (const [k, f] of fans) if (k !== persona && (!menor || f.monedas < (fans.get(menor)?.monedas ?? 0))) menor = k;
        fans.delete(menor);
      }
    }
    sumar(destino, Math.round(monedas * multiplicador(horaFeliz)));
  }

  function alChat(ev: EventoChat): void {
    const e = estado.obtener();
    const persona = claveDe(ev);
    if (!persona) return;
    const frente = alFrente(e);
    if (frente) {
      // Rotación: votar por quien está al frente, una vez por turno.
      const b = e.bailarinas.find((x) => x.id === frente);
      const vota = equipoPorNumero(ev.texto, [b?.numeros ?? []]) === 0 || /^(voto|vote|votar)\b/.test(palabraClave(ev.texto));
      const lista = votantes[frente] ?? [];
      if (!vota || lista.includes(persona) || lista.length >= MAX_PERSONAS) return;
      votantes = { ...votantes, [frente]: [...lista, persona] };
      sumar({ id: frente, parte: 'solo' }, e.puntosVoto, 1);
      return;
    }
    if (!prueba && !rondaEnCurso(e.reloj)) return;
    const b = e.bailarinas[equipoPorNumero(ev.texto, e.bailarinas.map((x) => x.numeros))];
    if (!b || personas.get(persona) === b.id || (!personas.has(persona) && personas.size >= MAX_PERSONAS)) return;
    personas.set(persona, b.id);
    guardar();
  }

  function alLike(ev: EventoLike): void {
    if (!cuentanLikes(conteo)) return;
    const destino = destinoDe(estado.obtener(), claveDe(ev));
    if (!destino) return;
    const [base, resto] = puntosDeLikes(Number(ev.cantidad) || 0, restoLikes[destino.id] ?? 0, conteo);
    restoLikes[destino.id] = resto;
    sumar(destino, Math.round(base * multiplicador(horaFeliz)));
  }

  /** Pasada la gracia, la ganadora suma una batalla (una sola vez por ronda, aunque se recargue OBS). */
  function cerrarBatalla(pk: LecturaReloj): void {
    const e = estado.obtener();
    if (pk.estado !== 'fin' || enGracia(e.reloj) || cerrada === e.ronda) return;
    cerrada = e.ronda;
    const id = liderDe(e.bailarinas, e.puntos);
    if (id) {
      const de = e.noche[id] ?? VACIO;
      estado.fijar({ ...e, noche: { ...e.noche, [id]: { ...de, victorias: de.victorias + 1 } }, animar: true });
      if (e.sonido) sonar({ frecuencia: 784, duracion: 0.7, subida: 1.5 });
    }
    guardar();
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig,
    alEvento(ev) {
      if (ev.tipo === 'regalo') alRegalo(ev);
      else if (ev.tipo === 'chat') alChat(ev);
      else if (ev.tipo === 'like') alLike(ev);
    },
    quitarSuma(id) {
      estado.fijar((e) => ({ ...e, sumas: e.sumas.filter((s) => s.id !== id) }));
    },
    alPintarReloj(pk, turno) {
      const { sonido } = estado.obtener();
      const corre = turno.fase === 'corre' ? turno.restanteMs : pk.estado === 'corre' ? pk.restanteMs : null;
      const segundo = corre === null ? 0 : Math.ceil(corre / 1000);
      const tic = `${turno.fase}-${turno.turno}-${segundo}`;
      if (sonido && segundo > 0 && segundo <= AVISO_FINAL_S && tic !== ultimoTic) sonar({ frecuencia: 990, duracion: 0.08, volumen: 0.08, subida: 1 });
      ultimoTic = tic;
      if (sonido && pk.estado === 'fin' && pkAntes === 'corre') sonar({ frecuencia: 523, duracion: 0.9, subida: 2 });
      pkAntes = pk.estado;
      // Entra una al frente, o termina su turno (solo si se vio pasar).
      const ahora = `${turno.fase}-${turno.turno}`;
      if (sonido && turnoAntes && ahora !== turnoAntes) {
        if (turno.fase === 'corre' && !turnoAntes.startsWith('pausa')) sonar({ frecuencia: 587, duracion: 0.6, subida: 1.5 });
        else if (turno.fase === 'cambio' || turno.fase === 'fin') sonar({ frecuencia: 523, duracion: 0.9, subida: 2 });
      }
      turnoAntes = ahora;
      cerrarBatalla(pk);
    },
  };
}
