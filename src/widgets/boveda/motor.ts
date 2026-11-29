// =============================================================================
// widgets/boveda/motor.ts — Reglas de la "Bóveda dorada" (sin React)
//
// Caja sorpresa: los regalos (precio × cantidad; sin precio, `v`) llenan una barra hacia una meta
// de monedas; al llegar, el candado se abre y aparece el texto secreto. El progreso y si está
// abierta se guardan en live-tools:boveda:<w> como { ro, m, a }. Órdenes del panel: `ro` nueva =
// cerrar y volver a 0; `ab` = 1 = abrir aunque no se llegue a la meta.
// Mapa de aventura (`md: 'mapa'`): las mismas monedas mueven una ficha por un camino de casillas
// (una cada `pc` monedas); la meta es llegar al tesoro, después de la última casilla. Al caer en
// una casilla, `llegada` la muestra unos segundos y, con `rc`, los retos y trampas van a la Cola
// de retos (una vez por casilla y ronda).
// Bingo de regalos (`md: 'bingo'`): cada regalo marca su casilla del cartón de 3 × 3 (`bn` de ese
// regalo por casilla); cada línea nueva muestra el premio de la línea (y va a la Cola con `rc`) y
// el cartón lleno abre el premio mayor. Las marcas se guardan con lo demás (`b`).
// (Port de legado/js/widgets/boveda.js.)
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { multiplicador, type HoraFeliz } from '../../nucleo/conteo';
import { unaVezPorRonda } from '../../nucleo/final';
import { escribirGuardado, leerGuardado, mandarReto } from '../../nucleo/juego';
import { sonar } from '../../nucleo/sonido';
import type { EventoLive, EventoRegalo } from '../../tipos/eventos';
import { LINEAS_BINGO, normalizarBingo, normalizarCasillas, type Casilla, type CasillaBingo, type ConfigBoveda } from './config';

export const CLAVE_GUARDADO = 'live-tools:boveda:';

export interface EstadoBoveda {
  titulo: string;
  pista: string;
  /** El secreto (solo se pinta cuando la bóveda está abierta). */
  secreto: string;
  meta: number;
  ronda: number | null;
  monedas: number;
  abierta: boolean;
  /** La animación de apertura (solo al abrir; un cambio en vivo posterior no la corta). */
  abriendo: boolean;
  /** false = el último cambio de monedas vino de la configuración (las cifras saltan). */
  animarCifras: boolean;
  /** Cuántos regalos (reinicia la animación "golpe"). */
  golpes: number;
  /** 'mapa' = Mapa de aventura · 'bingo' = Bingo de regalos. */
  modo: 'boveda' | 'mapa' | 'bingo';
  /** Bingo: las 9 casillas, cuántas veces se marcó cada una, cuántas hacen falta y el premio de línea. */
  bingo: CasillaBingo[];
  marcas: number[];
  porCasillaBingo: number;
  premioLinea: string;
  /** Bingo: la última línea completada (`clave` reinicia el cartel) o null. */
  linea: { cuantas: number; clave: number } | null;
  casillas: Casilla[];
  /** Monedas por casilla (mapa). */
  porCasilla: number;
  /** La casilla en la que acaba de caer la ficha (1 … casillas) o null; `clave` reinicia el cartel. */
  llegada: { casilla: number; clave: number } | null;
}

/** En qué casilla va la ficha: 0 = salida, 1 … n = casillas, n + 1 = tesoro. */
/** Bingo: ¿la casilla i está completa? (sin regalo, ya viene marcada). */
export const marcada = (e: Pick<EstadoBoveda, 'bingo' | 'marcas' | 'porCasillaBingo'>, i: number): boolean =>
  !e.bingo[i]?.giftId || (e.marcas[i] ?? 0) >= e.porCasillaBingo;

/** Bingo: las líneas completas (índices de LINEAS_BINGO). */
export const lineasCompletas = (e: Pick<EstadoBoveda, 'bingo' | 'marcas' | 'porCasillaBingo'>): number[] =>
  LINEAS_BINGO.map((l, i) => (l.every((c) => marcada(e, c)) ? i : -1)).filter((i) => i >= 0);

export const casillaDe = (e: Pick<EstadoBoveda, 'monedas' | 'porCasilla' | 'casillas' | 'abierta'>): number =>
  (e.abierta ? e.casillas.length + 1 : Math.min(e.casillas.length + 1, Math.floor(e.monedas / Math.max(1, e.porCasilla))));

export interface MotorBoveda extends Observable<EstadoBoveda> {
  aplicarConfig(cfg: ConfigBoveda): void;
  alEvento(evento: EventoLive): void;
  /** El cartel de la casilla ya se mostró. */
  quitarLlegada(clave: number): void;
  /** El cartel de la línea del bingo ya se mostró. */
  quitarLinea(clave: number): void;
}

export function crearMotorBoveda(): MotorBoveda {
  const estado = crearEstadoObservable<EstadoBoveda>({
    titulo: '', pista: '', secreto: '', meta: 1000, ronda: null, monedas: 0, abierta: false,
    abriendo: false, animarCifras: false, golpes: 0, modo: 'boveda', casillas: [], porCasilla: 100, llegada: null,
    bingo: normalizarBingo([]), marcas: Array(9).fill(0), porCasillaBingo: 1, premioLinea: '', linea: null,
  });
  let siguienteLinea = 1;
  let siguienteLlegada = 1;
  let cola = '';
  let widgetId = '';
  let valorRegalo = 1;
  let sonido = true;
  let claveGuardado = '';

  const guardar = (e: EstadoBoveda): void => escribirGuardado(claveGuardado, {
    ro: e.ronda, m: e.monedas, a: e.abierta ? 1 : 0, ...(e.modo === 'bingo' ? { b: e.marcas } : {}),
  });

  /** Abre la bóveda (siempre con animación y, con sonido, dos tonos). */
  function abrir(e: EstadoBoveda): EstadoBoveda {
    const abierta = { ...e, abierta: true, abriendo: true, animarCifras: false };
    guardar(abierta);
    if (sonido) {
      sonar({ frecuencia: 523, duracion: 0.5, subida: 1.5 });
      setTimeout(() => sonar({ frecuencia: 784, duracion: 0.9, subida: 1.5 }), 220);
    }
    return abierta;
  }

  let horaFeliz: HoraFeliz | undefined; // la Hora feliz que manda el panel (cfg.hf)

  /** Aplica una configuración. Puede llegar en cualquier momento (cambios en vivo, órdenes del panel). */
  function aplicarConfig(cfg: ConfigBoveda): void {
    horaFeliz = cfg.hf;
    valorRegalo = Math.max(0, Number(cfg.v) || 1);
    sonido = cfg.s !== 0;
    claveGuardado = `${CLAVE_GUARDADO}${cfg.w || 'url'}`;
    cola = String(cfg.rc || '');
    widgetId = String(cfg.w || '');
    const mapa = cfg.md === 'mapa';
    const bingo = cfg.md === 'bingo';
    const casillas = mapa ? normalizarCasillas(cfg.cs) : [];
    const porCasilla = Math.max(1, Math.round(Number(cfg.pc) || 100));
    let e: EstadoBoveda = {
      ...estado.obtener(),
      titulo: String(cfg.ti ?? 'Bóveda dorada').slice(0, 40),
      pista: String(cfg.pi ?? 'Premio secreto').slice(0, 60),
      secreto: String(cfg.sec || '').slice(0, 80),
      // En el mapa, la meta es llegar al tesoro: una casilla más que las del camino.
      // En el bingo las monedas no abren nada: lo abre el cartón lleno.
      meta: bingo ? Number.MAX_SAFE_INTEGER : mapa ? (casillas.length + 1) * porCasilla : Math.max(1, Math.round(Number(cfg.o) || 1000)),
      animarCifras: false,
      modo: bingo ? 'bingo' : mapa ? 'mapa' : 'boveda',
      casillas,
      porCasilla,
      bingo: normalizarBingo(cfg.bg),
      porCasillaBingo: Math.min(100, Math.max(1, Math.round(Number(cfg.bn) || 1))),
      premioLinea: String(cfg.bp ?? '').trim().slice(0, 80),
    };
    // Ronda nueva (el panel pulsó "Cerrar y reiniciar"): bóveda cerrada y progreso en 0.
    const nuevaRonda = Number(cfg.ro) || 0;
    if (nuevaRonda !== e.ronda) {
      const guardado = leerGuardado<{ ro: number; m: unknown; a: number; b?: unknown }>(claveGuardado);
      const deEstaRonda = guardado?.ro === nuevaRonda;
      const marcas = deEstaRonda && Array.isArray(guardado.b) ? guardado.b : [];
      e = {
        ...e,
        ronda: nuevaRonda,
        monedas: deEstaRonda ? Math.max(0, Number(guardado.m) || 0) : 0,
        abierta: deEstaRonda ? guardado.a === 1 : false,
        marcas: Array.from({ length: 9 }, (_, i) => Math.max(0, Number(marcas[i]) || 0)),
        linea: null,
      };
    }
    // "Abrir ahora" del panel, o una meta que bajó hasta lo que ya se juntó.
    if (!e.abierta && (cfg.ab === 1 || e.monedas >= e.meta)) e = abrir(e);
    else if (!e.abierta) e = { ...e, abriendo: false };
    estado.fijar(e);
  }

  /** Bingo: el regalo marca su casilla (y las siguientes del mismo regalo, si sobra). */
  function marcarBingo(e: EstadoBoveda, giftId: string, cantidad: number, usuario: string): EstadoBoveda {
    const marcas = [...e.marcas];
    let queda = cantidad;
    e.bingo.forEach((c, i) => {
      if (!queda || !c.giftId || c.giftId !== giftId) return;
      const falta = Math.max(0, e.porCasillaBingo - (marcas[i] ?? 0));
      const pone = Math.min(falta, queda);
      marcas[i] = (marcas[i] ?? 0) + pone;
      queda -= pone;
    });
    if (queda === cantidad) return e; // este regalo no está en el cartón (o ya está marcado)
    const antes = lineasCompletas(e).length;
    let nuevo: EstadoBoveda = { ...e, marcas };
    const despues = lineasCompletas(nuevo).length;
    if (nuevo.bingo.every((_, i) => marcada(nuevo, i))) return abrir(nuevo);
    if (despues > antes) {
      nuevo = { ...nuevo, linea: { cuantas: despues, clave: siguienteLinea++ } };
      if (sonido) [659, 784, 988].forEach((f, k) => setTimeout(() => sonar({ frecuencia: f, duracion: 0.3, volumen: 0.1, onda: 'triangle', subida: 1 }), k * 110));
      if (cola && nuevo.premioLinea) {
        unaVezPorRonda(`bingo${despues}`, widgetId, Number(nuevo.ronda) || 0, () => {
          void mandarReto(cola, { texto: `Línea de bingo: ${nuevo.premioLinea}`, usuario, origen: 'Bingo de regalos' });
        });
      }
    } else if (sonido) sonar({ frecuencia: 880, duracion: 0.12, volumen: 0.07, onda: 'triangle', subida: 1.2 });
    return nuevo;
  }

  function alRegalo(evento: EventoRegalo): void {
    let e = estado.obtener();
    if (e.abierta) return;
    // TikTok no siempre manda el precio: entonces vale lo configurado en el panel.
    const suma = (Number(evento.diamantes) || valorRegalo) * Math.max(1, Number(evento.cantidad) || 1) * multiplicador(horaFeliz); // Hora feliz: x veces
    if (!suma) return;
    const antes = casillaDe(e);
    e = { ...e, monedas: e.monedas + suma, animarCifras: true, golpes: e.golpes + 1 };
    if (e.modo === 'bingo') {
      e = marcarBingo(e, String(evento.giftId), Math.max(1, Number(evento.cantidad) || 1), evento.usuario || '');
      guardar(e);
      estado.fijar(e);
      return;
    }
    guardar(e);
    // Mapa: ¿cayó en una casilla nueva del camino?
    const ahora = casillaDe(e);
    if (e.modo === 'mapa' && ahora > antes && ahora <= e.casillas.length) {
      e = { ...e, llegada: { casilla: ahora, clave: siguienteLlegada++ } };
      const c = e.casillas[ahora - 1];
      if (sonido) sonar({ frecuencia: c?.tipo === 't' ? 220 : 660, duracion: 0.35, subida: c?.tipo === 't' ? 0.6 : 1.5 });
      if (c && c.tipo !== 'p' && cola) {
        unaVezPorRonda(`mapa${ahora}`, widgetId, Number(e.ronda) || 0, () => {
          void mandarReto(cola, { texto: `${c.tipo === 't' ? 'Trampa' : 'Reto'}: ${c.texto}`, usuario: evento.usuario || '', origen: 'Mapa de aventura' });
        });
      }
    }
    // Al abrirse, las cifras saltan al valor final (en el original, abrir repinta sin animar).
    if (e.monedas >= e.meta) e = abrir(e);
    estado.fijar(e);
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig,
    alEvento(evento) {
      if (evento.tipo === 'regalo') alRegalo(evento);
    },
    quitarLlegada(clave) {
      estado.fijar((e) => (e.llegada?.clave === clave ? { ...e, llegada: null } : e));
    },
    quitarLinea(clave) {
      estado.fijar((e) => (e.linea?.clave === clave ? { ...e, linea: null } : e));
    },
  };
}
