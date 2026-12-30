// =============================================================================
// vistas/zukaa/config.ts — Ajustes de «Zukaa» y configuración de su widget
//
// Se registra en sincronizar AL CARGAR; config() es PURA. Claves en src/widgets/zukaa/config.ts.
// La batalla PK va en modo número, como las demás competencias (panel/datos/numeros.ts); la rotación en
// solitario, en panel/datos/zukaa.ts.
// Secciones: 1. Ajustes · 2. Configuración · 3. Órdenes de la rotación
// =============================================================================

import type { Draft } from 'immer';
import { CAMBIO_S, empezarTurno, leerTurno, pausarTurno, TURNO_S, type PuntoRotacion } from '../../../nucleo/turnos';
import type { EstadoPanel } from '../../../tipos/panel';
import type { RelojRonda } from '../../../tipos/reloj';
import { MAX_ZUKAA, PUNTOS_VOTO, type ConfigZukaa, type VistaZukaa } from '../../../widgets/zukaa/config';
import { bailarinasActivas, bailarinasDe, fotosDe, type Bailarina } from '../../datos/bailarinas';
import { claveLiga } from '../../datos/liga';
import { claveConteo, claveFinal, claveHoraFeliz, type AjustesConteo, type AjustesFinal } from '../../datos/modulos';
import { numerosVigentes } from '../../datos/numeros';
import { ID_ZUKAA, rotacionDe, turnoS, type AjustesRotacion } from '../../datos/zukaa';
import { ajustesDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { acotarDuracion, textoLimpio } from '../../utiles/piezas';
import { preciosDelCatalogo } from '../bailarinas/config';
import { idColaDe } from '../cola/compartido';

export const ID = ID_ZUKAA;


// -----------------------------------------------------------------------------
// 1. Ajustes
// -----------------------------------------------------------------------------

export type AjustesZukaa = {
  titulo: string;
  vista: VistaZukaa;
  /** Al terminar la batalla o la rotación, mostrar sola la clasificación. */
  autoTabla: boolean;
  verFans: boolean;
  sonido: boolean;
  /** Quiénes juegan, en el orden de los turnos ([] = todas las activas). */
  participantes: string[];
  /** Batalla PK. */
  ronda: number;
  duracion: number;
  reloj: RelojRonda;
  /** Cambia al empezar otra rotación: sus puntos y votos vuelven a 0. */
  rondaSolo: number;
  puntosVoto: number;
  /** Cambia con «Noche nueva»: la clasificación vuelve a 0. */
  noche: number;
} & AjustesRotacion & AjustesConteo & AjustesFinal;

export const POR_DEFECTO: AjustesZukaa = {
  titulo: 'Zukaa',
  vista: 'pk',
  autoTabla: true,
  verFans: true,
  sonido: true,
  participantes: [],
  ronda: 0,
  duracion: 180,
  reloj: { e: 'listo', fin: 0, r: 0 },
  orden: [],
  turno: 0,
  relojSolo: { e: 'listo', fin: 0, r: 0 },
  duracionTurno: TURNO_S,
  cambio: CAMBIO_S,
  auto: true,
  rondaSolo: 0,
  puntosVoto: PUNTOS_VOTO,
  noche: 0,
};

export const duracionDe = (a: AjustesZukaa): number => acotarDuracion(a.duracion, POR_DEFECTO.duracion);
export const puntosVotoDe = (a: AjustesZukaa): number => Math.min(1000, Math.max(0, Math.round(Number(a.puntosVoto) || 0)));

/** Quiénes juegan: las marcadas (activas) o, sin marcar a ninguna, todas las activas; hasta 8. */
export function participantesDe(estado: EstadoPanel, a: Pick<AjustesZukaa, 'participantes'>): Bailarina[] {
  const marcadas = bailarinasDe(estado, a.participantes);
  return (marcadas.length ? marcadas : bailarinasActivas(estado)).slice(0, MAX_ZUKAA);
}


// -----------------------------------------------------------------------------
// 2. Configuración
// -----------------------------------------------------------------------------

export function configZukaa(estado: EstadoPanel): ConfigZukaa {
  const a = ajustesDe(estado, ID, POR_DEFECTO);
  const numeros = numerosVigentes(estado);
  const lista = participantesDe(estado, a);
  // Sin empezar, la rotación sigue la lista de ahora; empezada, su orden queda fijo.
  const detenida = a.relojSolo.e === 'listo' || !a.orden.length;
  const rotacion = rotacionDe(detenida ? { ...a, orden: lista.map((b) => b.id), turno: 0 } : a);
  return {
    ti: textoLimpio(a.titulo).slice(0, 40),
    vi: a.vista,
    at: a.autoTabla ? 1 : 0,
    b: lista.map((b) => {
      const [f] = fotosDe([b]);
      return {
        i: b.id, n: textoLimpio(b.nombre).slice(0, 24), c: b.color,
        ...(numeros[b.id] ? { nu: numeros[b.id] } : {}), ...(f ? { f } : {}),
      };
    }),
    t: { ...a.reloj, d: duracionDe(a) },
    ro: a.ronda,
    so: { ...rotacion, ro: a.rondaSolo },
    pv: puntosVotoDe(a),
    no: a.noche,
    tf: a.verFans ? 1 : 0,
    s: a.sonido ? 1 : 0,
    pr: preciosDelCatalogo(estado),
    ...claveConteo({ ...a, chat: false }), // el chat ya es la forma de unirse (con el número)
    ...claveFinal(a, a.castigoACola ? idColaDe(estado) : ''),
    ...claveLiga(estado),
    ...claveHoraFeliz(estado),
  };
}

registrar(ID, { config: configZukaa });


// -----------------------------------------------------------------------------
// 3. Órdenes (cambian los ajustes; la vista los sube al instante)
// -----------------------------------------------------------------------------

type Borrador = Draft<AjustesZukaa>;

function anotar(a: Borrador, { i, t }: PuntoRotacion): void {
  a.turno = i;
  a.relojSolo = { e: t.e, fin: t.fin, r: t.r };
}

/** Empieza una rotación desde el turno 1, con los puntos y votos en 0. La batalla PK, si corre, se pausa. */
export function empezarRotacion(a: Borrador, ids: readonly string[], ahora: number = Date.now()): void {
  a.orden = [...ids];
  a.rondaSolo = ahora;
  a.vista = 'solo';
  pausarBatalla(a, ahora);
  anotar(a, empezarTurno(0, turnoS(a), ahora));
}

/** Pasa al frente el turno `i` ahora mismo, con su tiempo completo. */
export function pasarAlFrente(a: Borrador, i: number, ahora: number = Date.now()): void {
  a.vista = 'solo';
  pausarBatalla(a, ahora);
  anotar(a, empezarTurno(i, turnoS(a), ahora));
}

/** Aplica una acción de src/nucleo/turnos.ts (pausar, reanudar, alargar…). */
export function moverRotacion(a: Borrador, accion: (r: ReturnType<typeof rotacionDe>) => PuntoRotacion): void {
  anotar(a, accion(rotacionDe(a as AjustesZukaa)));
}

/** Termina el turno de ahora (en automático, sigue la próxima tras el cambio). */
export function terminarTurno(a: Borrador, ahora: number = Date.now()): void {
  anotar(a, { i: leerTurno(rotacionDe(a as AjustesZukaa), ahora).turno, t: { e: 'corre', fin: ahora, r: 0 } });
}

/** Termina la rotación entera: queda el resultado en pantalla. */
export function terminarRotacion(a: Borrador, ahora: number = Date.now()): void {
  anotar(a, { i: Math.max(0, a.orden.length - 1), t: { e: 'corre', fin: ahora, r: 0 } });
}

/** Vuelve al principio, detenida y en 0. */
export function reiniciarRotacion(a: Borrador, ahora: number = Date.now()): void {
  a.rondaSolo = ahora;
  anotar(a, { i: 0, t: { e: 'listo', fin: 0, r: 0 } });
}

/** Pausa la batalla PK si está corriendo (al empezar o reanudar la rotación). */
export function pausarBatalla(a: Borrador, ahora: number = Date.now()): void {
  const falta = (Number(a.reloj.fin) || 0) - ahora;
  if (a.reloj.e === 'corre' && falta > 0) a.reloj = { e: 'pausa', fin: 0, r: falta };
}

/** Antes de iniciar la batalla: se ve en pantalla y la rotación, si corre, queda en pausa. */
export function prepararBatalla(a: Borrador): void {
  a.vista = 'pk';
  if (['corre', 'cambio'].includes(leerTurno(rotacionDe(a as AjustesZukaa)).fase)) moverRotacion(a, pausarTurno);
}
