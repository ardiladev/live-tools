// =============================================================================
// widgets/show/motor/motor.ts — Reglas del «Show por rondas» (show.html)
//
// Port de aurea-tools (packages/core/src/motor.ts, 2026-12-18): no sabe de red ni de React;
// recibe eventos, órdenes y la hora, y entrega el estado público. Corre DENTRO del widget (OBS y
// la vista previa del panel); el panel manda las órdenes por la configuración (ver config.ts).
// Cambios frente al original:
//   - los números de las bailarinas son los de la semana, como en las competencias;
//   - unirse acepta «3», «#3», «3 💖» (como las demás competencias: nucleo/numeros.ts);
//   - los regalos llegan contados una vez al terminar el combo (rastreadorRegalos): los que llegan
//     durante la validación todavía cuentan para la ronda que acaba de terminar (con el
//     multiplicador que había al final de la ronda);
//   - la liga de la semana se anota en Supabase: el motor solo avisa (`anotar`, ver tipos.ts).
// Secciones: 1. Configuración · 2. Vistas públicas · 3. Estado interno · 4. Ayudas · 5. Motor
// =============================================================================

import { equipoPorNumero } from '../../../nucleo/numeros';
import {
  bloqueRemontada,
  bloqueRepechaje,
  bloqueRonda,
  crearPrograma,
  esPuntuable,
  fasePodio,
  faseActual,
  inicioDeFase,
  inicioDelSiguienteBloque,
  irAFase,
  pausar,
  proximaFase,
  reanudar,
  reemplazarDesde,
  saltarFase,
} from './programa';
import type {
  Anotacion,
  Aporte,
  Bailarina,
  Comodin,
  Config,
  EventoShow,
  Fase,
  Formato,
  Juego,
  Ms,
  MvpInfo,
  Persona,
  Programa,
  ResultadoRonda,
  TipoComodin,
  TipoFase,
} from './tipos';


// -----------------------------------------------------------------------------
// 1. Configuración
// -----------------------------------------------------------------------------

export const PALETA = ['#FF8A3D', '#FF4FA3', '#3EA8FF', '#22C76E', '#9B6BFF', '#F5C518', '#00C2C7', '#FF5A5A'];

export const CONFIG_INICIAL: Config = {
  bailarinas: [
    { id: 'luna', nombre: 'Luna', color: '#FF8A3D', numero: 1 },
    { id: 'mia', nombre: 'Mia', color: '#FF4FA3', numero: 2 },
    { id: 'vale', nombre: 'Vale', color: '#3EA8FF', numero: 3 },
    { id: 'sofi', nombre: 'Sofi', color: '#22C76E', numero: 4 },
    { id: 'dani', nombre: 'Dani', color: '#9B6BFF', numero: 5 },
  ],
  formato: 'rondas',
  rondas: 5,
  dur: { pausa: 15, prep: 5, ronda: 120, valida: 5, mvp: 10, podio: 20, remontada: 90 },
  lx: 10,
  pp: [5, 3, 2, 1, 0],
  fd: true,
  wv: { r: 1, f: 2, s: 3, t: 1, m: 2, p: 1 },
  burbujas: { activas: true, lugares: 3, vida: 4 },
  mvp: true,
  ocultos: [],
  ordenarBarra: true,
  vx: { activa: true, x: 3, s: 50, av: 10 },
  asientos: { activa: true, n: 10, s: 30, x: 3, d: 50, min: 1, en: 60 },
  tapsRonda: { activa: false, s: 30, pr: 2 },
  comodines: [],
  pronostico: { activo: true, pf: 'P' },
  repechaje: { activo: false, s: 45, m: 1.2, mm: 500, n: 1 },
  factorEntrega: true,
};

/** Turbo duplica los puntos de su bailarina. */
export const X_TURBO = 2;
/** Recarga de un comodín, por bailarina y por tipo. */
export const RECARGA_COMODIN_MS = 60_000;



// -----------------------------------------------------------------------------
// 2. Vistas públicas (lo que se pinta en OBS, en la pantalla de retorno y en el panel)
// -----------------------------------------------------------------------------

export interface PersonaVista {
  uid: string;
  apodo: string;
  foto?: string;
}

export interface BurbujaVista {
  persona: PersonaVista;
  /** Puntos de regalos desde que apareció la burbuja. */
  regalo: number;
  /** Taps desde que apareció la burbuja. */
  taps: number;
}

export interface BailarinaVista {
  id: string;
  nombre: string;
  color: string;
  /** Id de su foto (useFotos). */
  fotoId?: string;
  numero: number;
  puntos: number;
  /** Puntos de todas las fases cerradas del show. */
  puntosShow: number;
  /** Eliminación: puntos de juego acumulados del show (con la fase en curso). */
  acumulado: number;
  monedas: number;
  serie: number;
  trofeos: number;
  /** Desglose de la fase: puntos por regalos, puntos por taps y taps tal como llegaron. */
  regalos: number;
  tapsPts: number;
  taps: number;
  /** Sigue en juego (en eliminación, las que salieron no). */
  activa: boolean;
  escudo: boolean;
  /** Hora en que termina su turbo o su congelamiento. */
  turbo: Ms | null;
  congelada: Ms | null;
  /** Le están llegando muchos taps. */
  tapTap: boolean;
  /** Quien va de MVP en la fase. */
  lider: { persona: PersonaVista; puntos: number } | null;
  burbujas: BurbujaVista[];
  extra: number;
}

export interface FaseVista {
  tipo: TipoFase;
  /** Bloque del programa. */
  ronda: number;
  /** Número que se muestra. */
  n: number;
  juego: Juego;
  b?: string;
  final: boolean;
  /** Rondas del show (las de tipo ronda). */
  rondas: number;
  indice: number;
  total: number;
  inicio: Ms;
  fin: Ms;
  restante: Ms;
  transcurrido: Ms;
  duracion: Ms;
  pausado: boolean;
  terminado: boolean;
}

export interface MvpVista {
  persona: PersonaVista;
  puntos: number;
  reg: number;
  tap: number;
  taps: number;
}

export interface ResultadoVista extends Omit<ResultadoRonda, 'mvps'> {
  mvps: Record<string, MvpVista | null>;
}

export interface ShowVista {
  id: string;
  formato: Formato;
  fase: FaseVista;
  /** Un resumen por bloque del programa (para la tira de rondas). */
  bloques: Array<{ ronda: number; juego: Juego; n: number; final: boolean }>;
  bailarinas: BailarinaVista[];
  ultimo: ResultadoVista | null;
  campeona: { id: string; mvp: { persona: PersonaVista; puntos: number } | null; wins: number } | null;
  /** Wins que ganó cada una en este show. */
  winsShow: Record<string, number>;
  flotantes: Array<{ id: number; bailarina: string; texto: string; t: Ms }>;
  /** Multiplicador para todas (ventana programada o asientos). */
  multiplicador: { x: number; fuente: 'ventana' | 'asientos'; hasta: Ms } | null;
  /** «x3 próximamente»: cuándo empieza la ventana. */
  x3Pronto: { x: number; en: Ms } | null;
  asientos: {
    n: number;
    ocupados: PersonaVista[];
    inicio: Ms;
    fin: Ms;
    lleno: Ms | null;
    hasta: Ms | null;
    fallo: Ms | null;
    x: number;
  } | null;
  avisos: Array<{ id: number; texto: string; tipo: TipoAviso; t: Ms }>;
  pronostico: { abierto: boolean; n: number; final: boolean; total: number; votos: Record<string, number>; pf: string } | null;
  profetas: Array<{ persona: PersonaVista; veces: number }>;
  /** Remontada o repechaje en curso. */
  reto: { b: string; rival: string | null; meta: number; puntos: number; regalos: number; tapsPts: number; taps: number } | null;
  /** Top combos del show: quienes más regalos mandaron. */
  top: Array<{ persona: PersonaVista; regalos: number; monedas: number }>;
  /** Eliminadas, en orden de salida. */
  fuera: string[];
  /** Orden final del show (eliminación). */
  clasificacion: string[] | null;
}

export interface EstadoPublico {
  ahora: Ms;
  config: Config;
  show: ShowVista | null;
  /** Personas unidas a alguna de las bailarinas que valen ahora. */
  unidos: number;
}


// -----------------------------------------------------------------------------
// 3. Estado interno
// -----------------------------------------------------------------------------


type TipoAviso = 'comodin' | 'asientos' | 'escudo' | 'info';

interface Burbuja {
  uid: string;
  regalo: number;
  taps: number;
  ultimo: Ms;
}

interface Efecto {
  tipo: 'turbo' | 'congelar';
  id: string;
  desde: Ms;
  hasta: Ms;
  quien: Persona;
}

interface EstadoAsientos {
  bloque: number;
  inicio: Ms;
  fin: Ms;
  n: number;
  ocupados: Persona[];
  lleno: Ms | null;
  hasta: Ms | null;
  fallo: Ms | null;
}

interface Show {
  id: string;
  programa: Programa;
  formato: Formato;
  bailarinas: Bailarina[];
  numeros: Record<string, number>;
  personas: Record<string, Persona>;
  activas: string[];
  fuera: string[];
  escudos: Record<string, boolean>;
  bloque: number;
  puntos: Record<string, number>;
  monedas: Record<string, number>;
  regalos: Record<string, number>;
  tapsPts: Record<string, number>;
  tapsCrudos: Record<string, number>;
  aportes: Record<string, Record<string, Aporte>>;
  aportesShow: Record<string, Record<string, number>>;
  restos: Record<string, number>;
  burbujas: Record<string, Burbuja[]>;
  flotantes: Array<{ id: number; bailarina: string; texto: string; t: Ms }>;
  resultados: ResultadoRonda[];
  campeona: { id: string; mvp: { persona: Persona; puntos: number } | null; wins: number } | null;
  campeonaElim: string | null;
  clasificacion: string[] | null;
  winsShow: Record<string, number>;
  procesadas: number;
  terminado: boolean;
  reto: { b: string; rival: string | null; meta: number } | null;
  asientos: EstadoAsientos | null;
  asientosBloque: number;
  efectos: Efecto[];
  avisos: Array<{ id: number; texto: string; tipo: TipoAviso; t: Ms }>;
  recargas: Record<string, Ms>;
  pronosticos: Record<string, string>;
  pronosticoBloque: number;
  profetas: Record<string, { veces: number; t: Ms }>;
  likes: { vistos: number; totalInicio: number | null; totalUltimo: number | null };
  tapTap: Record<string, { n: number; t: Ms }>;
  top: Record<string, { regalos: number; monedas: number }>;
  repechajes: number;
}


// -----------------------------------------------------------------------------
// 4. Ayudas
// -----------------------------------------------------------------------------

function slug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function entero(x: unknown, min: number, max: number, porDefecto: number): number {
  const n = Math.round(Number(x));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : porDefecto;
}

function decimal(x: unknown, min: number, max: number, porDefecto: number): number {
  const n = Number(x);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : porDefecto;
}

const TIPOS_COMODIN: TipoComodin[] = ['turbo', 'escudo', 'congelar'];
/** Hasta cuántas bailarinas entran en un show (la barra se vuelve ilegible con más). */
export const MAX_BAILARINAS = 8;

/** Limpia una configuración que llega del panel o del disco. */
export function normalizarConfig(c: Partial<Config>): Config {
  const base = CONFIG_INICIAL;
  const lista = Array.isArray(c.bailarinas) ? c.bailarinas : base.bailarinas;
  const usados = new Set<string>();
  const numeros = new Set<number>();
  const bailarinas: Bailarina[] = [];
  lista.slice(0, MAX_BAILARINAS).forEach((b, i) => {
    if (!b || typeof b.nombre !== 'string' || !b.nombre.trim()) return;
    const nombre = b.nombre.trim().slice(0, 24);
    let id = String(b.id || slug(nombre) || `b${i + 1}`);
    while (usados.has(id)) id = `${id}-${i + 1}`;
    usados.add(id);
    const color = typeof b.color === 'string' && /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : PALETA[i % PALETA.length]!;
    // El número de la semana; si falta o se repite, el siguiente libre.
    let numero = Math.round(Number(b.numero));
    if (!(numero >= 1 && numero <= 999) || numeros.has(numero)) {
      numero = 1;
      while (numeros.has(numero)) numero++;
    }
    numeros.add(numero);
    const bailarina: Bailarina = { id, nombre, color, numero };
    if (typeof b.fotoId === 'string' && /^[\w-]{8,64}$/.test(b.fotoId)) bailarina.fotoId = b.fotoId;
    bailarinas.push(bailarina);
  });
  const dur = { ...base.dur, ...c.dur };
  const pp = Array.isArray(c.pp) && c.pp.length ? c.pp.map((x) => Math.max(0, Number(x) || 0)) : base.pp;
  const wv = { ...base.wv, ...c.wv };
  const vx = { ...base.vx, ...c.vx };
  const as = { ...base.asientos, ...c.asientos };
  const tp = { ...base.tapsRonda, ...c.tapsRonda };
  const rp = { ...base.repechaje, ...c.repechaje };
  const comodines: Comodin[] = Array.isArray(c.comodines)
    ? c.comodines
        .filter((x) => x && TIPOS_COMODIN.includes(x.k) && /^\d{1,20}$/.test(String(x.g ?? '').trim()))
        .map((x) => ({ g: String(x.g).trim(), k: x.k, d: entero(x.d, 1, 120, x.k === 'congelar' ? 10 : 20) }))
    : base.comodines;
  return {
    bailarinas: bailarinas.length >= 2 ? bailarinas : base.bailarinas,
    formato: c.formato === 'elim' ? 'elim' : 'rondas',
    rondas: entero(c.rondas, 1, 10, base.rondas),
    dur: {
      pausa: entero(dur.pausa, 2, 600, base.dur.pausa),
      prep: entero(dur.prep, 1, 30, base.dur.prep),
      ronda: entero(dur.ronda, 5, 1800, base.dur.ronda),
      valida: entero(dur.valida, 1, 30, base.dur.valida),
      mvp: entero(dur.mvp, 4, 30, base.dur.mvp),
      podio: entero(dur.podio, 5, 120, base.dur.podio),
      remontada: entero(dur.remontada, 10, 600, base.dur.remontada),
    },
    lx: entero(c.lx, 1, 1000, base.lx),
    pp,
    fd: c.fd ?? base.fd,
    wv: {
      r: entero(wv.r, 0, 10, base.wv.r),
      f: entero(wv.f, 0, 10, base.wv.f),
      s: entero(wv.s, 0, 10, base.wv.s),
      t: entero(wv.t, 0, 10, base.wv.t),
      m: entero(wv.m, 0, 10, base.wv.m),
      p: entero(wv.p, 0, 10, base.wv.p),
    },
    burbujas: {
      activas: c.burbujas?.activas ?? base.burbujas.activas,
      lugares: entero(c.burbujas?.lugares, 1, 5, base.burbujas.lugares),
      vida: entero(c.burbujas?.vida, 1, 30, base.burbujas.vida),
    },
    mvp: c.mvp ?? base.mvp,
    ocultos: Array.isArray(c.ocultos) ? c.ocultos.map((x) => String(x).trim()).filter(Boolean).slice(0, 100) : [],
    ordenarBarra: c.ordenarBarra ?? base.ordenarBarra,
    vx: {
      activa: vx.activa === true,
      x: entero(vx.x, 2, 10, base.vx.x),
      s: entero(vx.s, 5, 600, base.vx.s),
      av: entero(vx.av, 0, 60, base.vx.av),
    },
    asientos: {
      activa: as.activa === true,
      n: entero(as.n, 2, 30, base.asientos.n),
      s: entero(as.s, 5, 300, base.asientos.s),
      x: entero(as.x, 2, 10, base.asientos.x),
      d: entero(as.d, 5, 600, base.asientos.d),
      min: entero(as.min, 1, 100_000, base.asientos.min),
      en: entero(as.en, 0, 1800, base.asientos.en),
    },
    tapsRonda: { activa: tp.activa === true, s: entero(tp.s, 5, 300, base.tapsRonda.s), pr: entero(tp.pr, 0, 20, base.tapsRonda.pr) },
    comodines,
    pronostico: {
      activo: c.pronostico?.activo ?? base.pronostico.activo,
      pf: (c.pronostico?.pf ?? base.pronostico.pf).replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() || 'P',
    },
    repechaje: {
      activo: rp.activo === true,
      s: entero(rp.s, 5, 600, base.repechaje.s),
      m: decimal(rp.m, 0, 10, base.repechaje.m),
      mm: entero(rp.mm, 0, 1_000_000, base.repechaje.mm),
      n: entero(rp.n, 0, 5, base.repechaje.n),
    },
    factorEntrega: c.factorEntrega ?? base.factorEntrega,
  };
}

/** Puntos de serie por puesto; las empatadas se reparten los puntos de sus puestos. */
export function puntosDeSerie(puntos: Record<string, number>, ids: string[], pp: number[], factor: number): Record<string, number> {
  const orden = [...ids].sort((a, b) => (puntos[b] ?? 0) - (puntos[a] ?? 0));
  const salida: Record<string, number> = {};
  let i = 0;
  while (i < orden.length) {
    const valor = puntos[orden[i]!] ?? 0;
    let j = i;
    while (j < orden.length && (puntos[orden[j]!] ?? 0) === valor) j++;
    let suma = 0;
    for (let k = i; k < j; k++) suma += pp[k] ?? 0;
    const cada = Math.round((suma / (j - i)) * factor * 100) / 100;
    for (let k = i; k < j; k++) salida[orden[k]!] = cada;
    i = j;
  }
  return salida;
}

/**
 * Factor de entrega: TikTok no manda todos los mensajes de likes, pero el total del LIVE
 * (totalLikeCount) sí sube. Factor = subida del total ÷ likes vistos, con tope de 5.
 */
export function factorEntrega(l: { vistos: number; totalInicio: number | null; totalUltimo: number | null }): number {
  if (l.vistos <= 0 || l.totalInicio === null || l.totalUltimo === null) return 1;
  const subida = l.totalUltimo - l.totalInicio;
  if (subida <= l.vistos) return 1;
  return Math.min(5, Math.round((subida / l.vistos) * 100) / 100);
}

/** «P3», «p 3» o «P03» → 3. */
export function leerPronostico(texto: string, pf: string): number | null {
  const escapado = pf.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`^\\s*${escapado}\\s*0?(\\d{1,2})\\s*$`, 'i').exec(texto);
  return m ? Number(m[1]) : null;
}

/** La única con más puntos (y más de cero); si hay empate arriba, ninguna. */
function unicaMaxima(ids: string[], puntos: Record<string, number>): string | null {
  const max = Math.max(0, ...ids.map((id) => puntos[id] ?? 0));
  if (max <= 0) return null;
  const arriba = ids.filter((id) => (puntos[id] ?? 0) === max);
  return arriba.length === 1 ? arriba[0]! : null;
}

/** Una persona para pintar (sin su @). */
function vistaPersona(p: Persona): PersonaVista {
  return p.foto ? { uid: p.uid, apodo: p.apodo, foto: p.foto } : { uid: p.uid, apodo: p.apodo };
}

function ceros(ids: string[]): Record<string, number> {
  return Object.fromEntries(ids.map((id) => [id, 0]));
}

function esFinalPuntuable(f: Fase): boolean {
  return (f.tipo === 'ronda' && f.final) || f.tipo === 'remontada';
}


// -----------------------------------------------------------------------------
// 5. Motor
// -----------------------------------------------------------------------------

/**
 * Motor del show. No sabe de red ni de React: recibe eventos, órdenes y la hora,
 * y entrega el estado público. Así corre igual en OBS, en la vista previa y en las pruebas.
 */
export class Motor {
  config: Config;
  show: Show | null = null;
  /**
   * Quién apoya a quién (uid → id de la bailarina). Se elige escribiendo el número en el chat
   * y vale para todos los shows del LIVE, hasta que se borre desde el panel.
   */
  uniones: Record<string, string> = {};
  revisionUniones = 0;
  /** Lo que hay que anotar en la Liga de la semana (lo pone el widget). */
  anotar: ((a: Anotacion) => void) | null = null;
  private contador = 0;

  constructor(opciones: { config?: Partial<Config>; uniones?: Record<string, string> } = {}) {
    this.config = normalizarConfig(opciones.config ?? CONFIG_INICIAL);
    if (opciones.uniones && typeof opciones.uniones === 'object') this.uniones = { ...opciones.uniones };
  }

  configurar(parcial: Partial<Config>): void {
    this.config = normalizarConfig({ ...this.config, ...parcial });
  }

  borrarUniones(): void {
    this.uniones = {};
    this.revisionUniones++;
  }

  /** Las bailarinas a las que uno se puede unir: las que siguen en juego o, sin show, las de la configuración. */
  private get lista(): Bailarina[] {
    const s = this.show;
    if (s && !s.terminado) return s.bailarinas.filter((b) => s.activas.includes(b.id));
    return this.config.bailarinas;
  }

  // ------------------------------------------------------------ comandos

  /** Empieza un show que arrancó a la hora `inicio` (la que puso el panel) y lo pone al día con `ahora`. */
  iniciarShow(inicio: Ms, ahora: Ms = inicio): void {
    const bailarinas = this.config.bailarinas.map((b) => ({ ...b }));
    const ids = bailarinas.map((b) => b.id);
    const numeros: Record<string, number> = {};
    for (const b of bailarinas) numeros[b.id] = b.numero;
    this.show = {
      id: String(inicio),
      programa: crearPrograma(this.config, bailarinas.length, inicio),
      formato: this.config.formato,
      bailarinas,
      numeros,
      personas: {},
      activas: [...ids],
      fuera: [],
      escudos: {},
      bloque: 0,
      puntos: ceros(ids),
      monedas: ceros(ids),
      regalos: ceros(ids),
      tapsPts: ceros(ids),
      tapsCrudos: ceros(ids),
      aportes: {},
      aportesShow: {},
      restos: {},
      burbujas: {},
      flotantes: [],
      resultados: [],
      campeona: null,
      campeonaElim: null,
      clasificacion: null,
      winsShow: ceros(ids),
      procesadas: -1,
      terminado: false,
      reto: null,
      asientos: null,
      asientosBloque: 0,
      efectos: [],
      avisos: [],
      recargas: {},
      pronosticos: {},
      pronosticoBloque: 0,
      profetas: {},
      likes: { vistos: 0, totalInicio: null, totalUltimo: null },
      tapTap: {},
      top: {},
      repechajes: 0,
    };
    this.tick(ahora);
  }

  pausar(ahora: Ms): void {
    if (this.show) this.show.programa = pausar(this.show.programa, ahora);
  }

  reanudar(ahora: Ms): void {
    if (this.show) this.show.programa = reanudar(this.show.programa, ahora);
    this.tick(ahora);
  }

  saltarFase(ahora: Ms): void {
    if (!this.show) return;
    this.show.programa = saltarFase(this.show.programa, ahora);
    this.tick(ahora);
  }

  /** Salta a la validación del bloque en curso. */
  terminarRonda(ahora: Ms): void {
    const s = this.show;
    if (!s) return;
    const fa = faseActual(s.programa, ahora);
    if (fa.fase.tipo !== 'pausa' && fa.fase.tipo !== 'prep' && !esPuntuable(fa.fase.tipo)) return;
    const i = proximaFase(s.programa, fa.indice, 'valida');
    if (i >= 0 && s.programa.fases[i]!.ronda === fa.fase.ronda) s.programa = irAFase(s.programa, ahora, i);
    this.tick(ahora);
  }

  terminarShow(): void {
    this.show = null;
  }

  /** Abre el reto de asientos (botón del panel o automático en el segundo `en` de la ronda). */
  abrirAsientos(ahora: Ms): boolean {
    const s = this.show;
    if (!s || s.terminado) return false;
    const fa = faseActual(s.programa, ahora);
    if (fa.fase.tipo !== 'ronda' && fa.fase.tipo !== 'remontada') return false;
    const a = s.asientos;
    if (a && ((a.lleno === null && a.fallo === null) || (a.hasta !== null && ahora < a.hasta))) return false;
    const c = this.config.asientos;
    s.asientos = { bloque: fa.fase.ronda, inicio: ahora, fin: ahora + c.s * 1000, n: c.n, ocupados: [], lleno: null, hasta: null, fallo: null };
    s.asientosBloque = fa.fase.ronda;
    return true;
  }

  /** Eliminación a mano (formato elim): sale ya y el programa se rehace. */
  eliminar(id: string, ahora: Ms): void {
    const s = this.show;
    if (!s || s.formato !== 'elim' || !s.activas.includes(id) || s.activas.length <= 2) return;
    const fa = faseActual(s.programa, ahora);
    if (fa.fase.juego === 'remontada') return;
    s.activas = s.activas.filter((x) => x !== id);
    s.fuera.push(id);
    this.aviso(s, `Sale del show: #${s.numeros[id]} ${this.nombre(s, id)}`, 'info', ahora);
    this.rehacerDesdeAhora(s, ahora);
  }

  /** Deshace una eliminación (formato elim). */
  deshacerEliminacion(id: string, ahora: Ms): void {
    const s = this.show;
    if (!s || s.formato !== 'elim' || !s.fuera.includes(id)) return;
    const fa = faseActual(s.programa, ahora);
    if (fa.fase.juego === 'remontada' || (fa.fase.juego === 'repechaje' && fa.fase.b === id)) return;
    s.fuera = s.fuera.filter((x) => x !== id);
    s.activas = s.bailarinas.map((b) => b.id).filter((x) => x === id || s.activas.includes(x));
    this.aviso(s, `Vuelve al show: #${s.numeros[id]} ${this.nombre(s, id)}`, 'info', ahora);
    this.rehacerDesdeAhora(s, ahora);
  }

  /** Repechaje a mano para una eliminada: se agrega después del bloque en curso. */
  repechajeManual(id: string, ahora: Ms): void {
    const s = this.show;
    if (!s || s.formato !== 'elim' || !s.fuera.includes(id)) return;
    const fa = faseActual(s.programa, ahora);
    if (fa.fase.juego === 'remontada' || fa.fase.juego === 'repechaje') return;
    const desde = inicioDelSiguienteBloque(s.programa, fa.indice, fa.fase.ronda);
    s.repechajes++;
    this.rehacerElim(s, desde, { repechajeDe: id, bloqueAbierto: this.bloqueSinCerrar(s, fa.fase) });
  }

  // ------------------------------------------------------------ eventos del LIVE

  evento(e: EventoShow, ahora: Ms): void {
    this.avanzar(ahora);
    const persona = this.filtrar(e.persona);
    if (e.tipo === 'chat') {
      if (leerPronostico(e.texto, this.config.pronostico.pf) !== null) {
        this.pronosticar(persona, e.texto, ahora);
        return;
      }
      this.unir(persona.uid, e.texto);
      return;
    }
    const s = this.show;
    if (!s || s.terminado) return;
    const fa = faseActual(s.programa, ahora);
    const fase = fa.fase;
    const corriendo = s.programa.pausadoEn === null && !fa.terminado;
    const union = this.uniones[persona.uid];
    const unida = union && union in s.numeros ? union : null;
    const reto = fase.juego === 'remontada' || fase.juego === 'repechaje';

    if (e.tipo === 'regalo') {
      const top = (s.top[persona.uid] ??= { regalos: 0, monedas: 0 });
      top.regalos += e.unidades;
      top.monedas += e.monedas;
      s.personas[persona.uid] = persona;

      // El regalo llega cuando termina el combo: los de la validación son de la ronda que acaba
      // de terminar y valen con el multiplicador que había en su último momento.
      const enValidacion = fase.tipo === 'valida';
      const puntuable = corriendo && fase.juego !== 'taps' && (enValidacion || (esPuntuable(fase.tipo) && fase.tipo !== 'taps'));
      const destino = puntuable && reto ? (fase.b ?? null) : unida;
      if (!destino) return;
      s.monedas[destino] = (s.monedas[destino] ?? 0) + e.monedas;
      if (!puntuable) return;
      // El multiplicador es el de antes de este regalo: el turbo que activa o el asiento que llena
      // valen desde el siguiente (como en aurea-tools).
      const mult = this.multiplicador(s, destino, enValidacion ? fa.inicio - 1 : ahora).x;
      if (fase.tipo === 'ronda') this.intentarComodin(s, persona, e.giftId, destino, ahora);
      this.ocuparAsiento(s, persona, e.monedas, ahora);
      if (!s.activas.includes(destino) && fase.juego !== 'repechaje') return;
      if (this.congelada(s, destino, ahora)) return;
      const puntos = e.monedas * mult;
      this.sumar(s, destino, persona.uid, { reg: puntos }, ahora);
      s.regalos[destino] = (s.regalos[destino] ?? 0) + puntos;
      this.burbuja(s, destino, persona.uid, puntos, 0, ahora);
      s.flotantes.push({ id: ++this.contador, bailarina: destino, texto: mult > 1 ? `+${puntos} x${mult}` : `+${puntos}`, t: ahora });
      return;
    }

    // Taps
    if (corriendo && esPuntuable(fase.tipo)) {
      s.likes.vistos += e.cantidad;
      if (typeof e.total === 'number' && e.total > 0) {
        if (s.likes.totalInicio === null) s.likes.totalInicio = Math.max(0, e.total - e.cantidad);
        s.likes.totalUltimo = Math.max(s.likes.totalUltimo ?? 0, e.total);
      }
    }
    if (!corriendo || !esPuntuable(fase.tipo)) return;
    const destino = reto ? (fase.b ?? null) : unida;
    if (!destino) return;
    if (!s.activas.includes(destino) && fase.juego !== 'repechaje') return;
    if (this.congelada(s, destino, ahora)) return;
    s.personas[persona.uid] = persona;
    const mult = this.multiplicador(s, destino, ahora).x;
    let puntos: number;
    if (fase.tipo === 'taps') {
      puntos = e.cantidad * mult;
    } else {
      const total = (s.restos[persona.uid] ?? 0) + e.cantidad;
      puntos = Math.floor(total / this.config.lx) * mult;
      s.restos[persona.uid] = total % this.config.lx;
    }
    s.tapsCrudos[destino] = (s.tapsCrudos[destino] ?? 0) + e.cantidad;
    s.tapsPts[destino] = (s.tapsPts[destino] ?? 0) + puntos;
    const tt = (s.tapTap[destino] ??= { n: 0, t: ahora });
    tt.n = tt.n * Math.max(0, 1 - (ahora - tt.t) / 2000) + e.cantidad;
    tt.t = ahora;
    this.sumar(s, destino, persona.uid, { tap: puntos, taps: e.cantidad }, ahora);
    this.burbuja(s, destino, persona.uid, 0, e.cantidad, ahora);
  }

  private filtrar(p: Persona): Persona {
    const ocultos = this.config.ocultos.map((x) => x.replace(/^@/, '').toLowerCase());
    const usuario = (p.usuario ?? '').replace(/^@/, '').toLowerCase();
    const apodo = p.apodo.toLowerCase();
    if (ocultos.includes(p.uid.toLowerCase()) || (usuario && ocultos.includes(usuario)) || ocultos.includes(apodo)) {
      return { uid: p.uid, apodo: 'Anónimo' };
    }
    return p;
  }

  private nombre(s: Show, id: string): string {
    return s.bailarinas.find((b) => b.id === id)?.nombre ?? id;
  }

  private aviso(s: Show, texto: string, tipo: TipoAviso, t: Ms): void {
    s.avisos.push({ id: ++this.contador, texto, tipo, t });
    if (s.avisos.length > 6) s.avisos.shift();
  }

  private unir(uid: string, texto: string): void {
    const s = this.show;
    // Los números son fijos durante el show; el de una eliminada ya no une.
    const lista = s && !s.terminado ? s.bailarinas.filter((x) => s.activas.includes(x.id)) : this.config.bailarinas;
    const i = equipoPorNumero(texto, lista.map((x) => [x.numero]));
    const b = i >= 0 ? lista[i] : undefined;
    if (b && this.uniones[uid] !== b.id) {
      this.uniones[uid] = b.id;
      this.revisionUniones++;
    }
  }

  private pronosticar(persona: Persona, texto: string, ahora: Ms): void {
    const s = this.show;
    if (!s || s.terminado || !this.config.pronostico.activo) return;
    const fa = faseActual(s.programa, ahora);
    if ((fa.fase.tipo !== 'pausa' && fa.fase.tipo !== 'prep') || fa.fase.juego !== 'ronda') return;
    if (s.pronosticoBloque !== fa.fase.ronda) return;
    const n = leerPronostico(texto, this.config.pronostico.pf);
    const b = s.bailarinas.find((x) => s.numeros[x.id] === n && s.activas.includes(x.id));
    if (!b) return;
    s.pronosticos[persona.uid] = b.id;
    s.personas[persona.uid] ??= persona;
  }

  private multiplicador(s: Show, id: string | null, t: Ms): { x: number; fuente: 'ventana' | 'asientos' | 'turbo' | null } {
    let x = 1;
    let fuente: 'ventana' | 'asientos' | 'turbo' | null = null;
    const fa = faseActual(s.programa, t);
    const vx = this.config.vx;
    if (vx.activa && !fa.terminado && esFinalPuntuable(fa.fase) && fa.restante <= vx.s * 1000) {
      x = vx.x;
      fuente = 'ventana';
    }
    const a = s.asientos;
    if (a && a.lleno !== null && a.hasta !== null && t >= a.lleno && t < a.hasta && this.config.asientos.x > x) {
      x = this.config.asientos.x;
      fuente = 'asientos';
    }
    if (id && X_TURBO > x && s.efectos.some((e) => e.tipo === 'turbo' && e.id === id && t >= e.desde && t < e.hasta)) {
      x = X_TURBO;
      fuente = 'turbo';
    }
    return { x, fuente };
  }

  private congelada(s: Show, id: string, t: Ms): boolean {
    return s.efectos.some((e) => e.tipo === 'congelar' && e.id === id && t >= e.desde && t < e.hasta);
  }

  /** Un regalo elegido como comodín activa su efecto (si se puede); sus monedas suman igual. */
  private intentarComodin(s: Show, persona: Persona, giftId: string, destino: string, t: Ms): void {
    const cm = this.config.comodines.find((c) => c.g === giftId);
    if (!cm || !s.activas.includes(destino)) return;
    const fa = faseActual(s.programa, t);
    if (fa.fase.tipo !== 'ronda' || fa.restante <= 10_000) return;
    const recarga = `${destino}|${cm.k}`;
    if ((s.recargas[recarga] ?? 0) > t) return;
    const conEfecto = s.escudos[destino] === true || s.efectos.some((e) => e.tipo === 'turbo' && e.id === destino && e.hasta > t);
    const quien = persona.apodo;
    const etiqueta = (id: string) => `#${s.numeros[id]} ${this.nombre(s, id)}`;
    if (cm.k === 'turbo') {
      if (conEfecto) return;
      s.efectos.push({ tipo: 'turbo', id: destino, desde: t, hasta: t + cm.d * 1000, quien: persona });
      this.aviso(s, `${quien} activó TURBO para ${etiqueta(destino)}`, 'comodin', t);
    } else if (cm.k === 'escudo') {
      if (s.formato !== 'elim' || conEfecto) return;
      s.escudos[destino] = true;
      this.aviso(s, `${quien} activó ESCUDO para ${etiqueta(destino)}`, 'comodin', t);
    } else {
      const lider = unicaMaxima(s.activas, s.puntos);
      if (!lider || lider === destino || this.congelada(s, lider, t)) return;
      s.efectos.push({ tipo: 'congelar', id: lider, desde: t, hasta: t + cm.d * 1000, quien: persona });
      this.aviso(s, `${quien} CONGELÓ a ${etiqueta(lider)} por ${cm.d} s`, 'comodin', t);
    }
    s.recargas[recarga] = t + RECARGA_COMODIN_MS;
  }

  private ocuparAsiento(s: Show, persona: Persona, monedas: number, t: Ms): void {
    const a = s.asientos;
    if (!a || a.lleno !== null || a.fallo !== null || t >= a.fin) return;
    if (monedas < this.config.asientos.min || a.ocupados.some((p) => p.uid === persona.uid)) return;
    a.ocupados.push(persona);
    if (a.ocupados.length >= a.n) {
      a.lleno = t;
      a.hasta = t + this.config.asientos.d * 1000;
      this.aviso(s, `¡Asientos llenos! Regalos y taps valen x${this.config.asientos.x} por ${this.config.asientos.d} s`, 'asientos', t);
    }
  }

  private sumar(s: Show, id: string, uid: string, d: { reg?: number; tap?: number; taps?: number }, ahora: Ms): void {
    const porBailarina = (s.aportes[id] ??= {});
    const a = (porBailarina[uid] ??= { reg: 0, tap: 0, taps: 0, monedas: 0, t: ahora });
    const sube = (d.reg ?? 0) + (d.tap ?? 0);
    a.reg += d.reg ?? 0;
    a.tap += d.tap ?? 0;
    a.taps += d.taps ?? 0;
    if (sube > 0) {
      a.t = ahora;
      s.puntos[id] = (s.puntos[id] ?? 0) + sube;
      const delShow = (s.aportesShow[id] ??= {});
      delShow[uid] = (delShow[uid] ?? 0) + sube;
    }
  }

  private burbuja(s: Show, id: string, uid: string, regalo: number, taps: number, ahora: Ms): void {
    if (!this.config.burbujas.activas) return;
    const lista = (s.burbujas[id] ??= []);
    let b = lista.find((x) => x.uid === uid);
    if (!b) {
      b = { uid, regalo: 0, taps: 0, ultimo: ahora };
      lista.push(b);
    }
    b.regalo += regalo;
    b.taps += taps;
    b.ultimo = ahora;
  }

  // ------------------------------------------------------------ paso del tiempo

  /** Aplica los cambios de fase pendientes (cierres, reinicios, eliminaciones, podio). */
  avanzar(ahora: Ms): void {
    const s = this.show;
    if (!s) return;
    for (let vueltas = 0; vueltas < 200; vueltas++) {
      const fa = faseActual(s.programa, ahora);
      if (s.procesadas >= fa.indice) {
        if (fa.terminado && !s.terminado) s.terminado = true;
        break;
      }
      s.procesadas += 1;
      this.entrarFase(s, s.procesadas, ahora);
    }
  }

  tick(ahora: Ms): void {
    this.avanzar(ahora);
    const s = this.show;
    if (!s) return;
    const vida = this.config.burbujas.vida * 1000;
    for (const id of Object.keys(s.burbujas)) {
      s.burbujas[id] = (s.burbujas[id] ?? []).filter((b) => ahora - b.ultimo < vida);
    }
    s.flotantes = s.flotantes.filter((f) => ahora - f.t < 1600);
    s.avisos = s.avisos.filter((a) => ahora - a.t < 5000);
    s.efectos = s.efectos.filter((e) => ahora < e.hasta + 1000);
    for (const [id, tt] of Object.entries(s.tapTap)) if (ahora - tt.t > 2500) delete s.tapTap[id];

    // Asientos: apertura automática, tiempo agotado y limpieza.
    const fa = faseActual(s.programa, ahora);
    const corriendo = s.programa.pausadoEn === null && !fa.terminado;
    const c = this.config.asientos;
    if (c.activa && corriendo && fa.fase.tipo === 'ronda' && s.asientosBloque !== fa.fase.ronda && fa.transcurrido >= c.en * 1000) {
      if (fa.restante > 5_000) this.abrirAsientos(ahora);
      else s.asientosBloque = fa.fase.ronda;
    }
    const a = s.asientos;
    if (a) {
      if (a.lleno === null && a.fallo === null && ahora >= a.fin) {
        a.fallo = ahora;
        this.aviso(s, 'Asientos sin llenar', 'asientos', ahora);
      }
      if ((a.fallo !== null && ahora - a.fallo > 4000) || (a.hasta !== null && ahora - a.hasta > 1500)) s.asientos = null;
    }
  }

  private entrarFase(s: Show, indice: number, ahora: Ms): void {
    const previa = s.programa.fases[indice - 1];
    if (previa?.tipo === 'valida') this.cerrarBloque(s, previa, indice, ahora, inicioDeFase(s.programa, indice));
    const fase = s.programa.fases[indice];
    if (!fase) return;
    if (fase.ronda !== s.bloque) this.reiniciarBloque(s, fase);
    if (fase.tipo === 'remontada' || fase.tipo === 'repechaje') this.fijarReto(s, fase);
    if (fase.tipo === 'podio') this.coronar(s, inicioDeFase(s.programa, indice));
  }

  private reiniciarBloque(s: Show, fase: Fase): void {
    const ids = s.bailarinas.map((b) => b.id);
    s.bloque = fase.ronda;
    s.puntos = ceros(ids);
    s.monedas = ceros(ids);
    s.regalos = ceros(ids);
    s.tapsPts = ceros(ids);
    s.tapsCrudos = ceros(ids);
    s.aportes = {};
    s.restos = {};
    s.burbujas = {};
    s.flotantes = [];
    s.tapTap = {};
    s.likes = { vistos: 0, totalInicio: null, totalUltimo: null };
    if (s.asientos && !(s.asientos.hasta !== null && s.asientos.lleno !== null)) s.asientos = null;
    s.reto = null;
    if (fase.juego === 'remontada') this.fijarReto(s, fase);
    if (fase.juego === 'ronda' && fase.tipo !== 'podio') {
      s.pronosticos = {};
      s.pronosticoBloque = fase.ronda;
    }
  }

  /** Puntos de juego acumulados del show (eliminación): rondas y repechajes. */
  private acumulados(s: Show, conBloque = false): Record<string, number> {
    const acc = ceros(s.bailarinas.map((b) => b.id));
    for (const r of s.resultados) {
      if (r.juego !== 'ronda' && r.juego !== 'repechaje') continue;
      for (const [id, v] of Object.entries(r.puntos)) acc[id] = (acc[id] ?? 0) + v;
    }
    if (conBloque && s.resultados.every((r) => r.ronda !== s.bloque)) {
      const fase = s.programa.fases.find((f) => f.ronda === s.bloque);
      if (fase && (fase.juego === 'ronda' || fase.juego === 'repechaje')) {
        for (const [id, v] of Object.entries(s.puntos)) acc[id] = (acc[id] ?? 0) + v;
      }
    }
    return acc;
  }

  private monedasShow(s: Show, conBloque = true): Record<string, number> {
    const acc = ceros(s.bailarinas.map((b) => b.id));
    for (const r of s.resultados) for (const [id, v] of Object.entries(r.monedas)) acc[id] = (acc[id] ?? 0) + v;
    if (conBloque && s.resultados.every((r) => r.ronda !== s.bloque)) {
      for (const [id, v] of Object.entries(s.monedas)) acc[id] = (acc[id] ?? 0) + v;
    }
    return acc;
  }

  /** Remontada: la meta se lee de la tabla al empezar. Repechaje: la brecha con la penúltima. */
  private fijarReto(s: Show, fase: Fase): void {
    const acc = this.acumulados(s);
    const monedas = this.monedasShow(s, false);
    const orden = [...s.activas].sort(
      (a, b) => (acc[b] ?? 0) - (acc[a] ?? 0) || (monedas[b] ?? 0) - (monedas[a] ?? 0) || (s.numeros[a] ?? 0) - (s.numeros[b] ?? 0),
    );
    if (fase.juego === 'remontada') {
      if (orden.length < 2) {
        s.reto = null;
        return;
      }
      const rival = orden[0]!;
      const b = orden[1]!;
      const meta = Math.max(1, (acc[rival] ?? 0) - (acc[b] ?? 0) + 1);
      for (const f of s.programa.fases) if (f.ronda === fase.ronda) f.b = b;
      s.reto = { b, rival, meta };
    } else if (fase.juego === 'repechaje' && fase.b) {
      const b = fase.b;
      const penultima = orden[orden.length - 1] ?? null;
      const brecha = penultima ? Math.max(0, (acc[penultima] ?? 0) - (acc[b] ?? 0)) : 0;
      const meta = Math.max(this.config.repechaje.mm, Math.ceil(brecha * this.config.repechaje.m));
      s.reto = { b, rival: penultima, meta };
    }
  }

  private mvpDe(s: Show, id: string): MvpInfo | null {
    const aportes = s.aportes[id];
    if (!aportes) return null;
    let mejorUid: string | null = null;
    let mejor: Aporte | null = null;
    for (const [uid, a] of Object.entries(aportes)) {
      const total = a.reg + a.tap;
      if (total <= 0) continue;
      const totalMejor = mejor ? mejor.reg + mejor.tap : -1;
      // En un empate gana quien llegó primero a ese puntaje.
      if (!mejor || total > totalMejor || (total === totalMejor && a.t < mejor.t)) {
        mejor = a;
        mejorUid = uid;
      }
    }
    if (!mejor || !mejorUid) return null;
    const persona = s.personas[mejorUid] ?? { uid: mejorUid, apodo: 'Anónimo' };
    return { persona, puntos: mejor.reg + mejor.tap, reg: mejor.reg, tap: mejor.tap, taps: mejor.taps };
  }

  /** La que sale: la última del acumulado; en empate, la de menos monedas. El escudo salva una vez. */
  private candidataASalir(s: Show, t: Ms): string | null {
    const acc = this.acumulados(s);
    const monedas = this.monedasShow(s, false);
    const orden = [...s.activas].sort(
      (a, b) => (acc[a] ?? 0) - (acc[b] ?? 0) || (monedas[a] ?? 0) - (monedas[b] ?? 0) || (s.numeros[b] ?? 0) - (s.numeros[a] ?? 0),
    );
    for (const id of orden) {
      if (s.escudos[id]) {
        s.escudos[id] = false;
        this.aviso(s, `El escudo salvó a #${s.numeros[id]} ${this.nombre(s, id)}`, 'escudo', t);
        continue;
      }
      return id;
    }
    return null;
  }

  /** ¿El bloque de esta fase todavía no se cerró y es una ronda que eliminará al cerrar? */
  private bloqueSinCerrar(s: Show, fase: Fase): boolean {
    return fase.juego === 'ronda' && fase.n >= 2 && fase.tipo !== 'mvp' && s.resultados.every((r) => r.ronda !== fase.ronda);
  }

  private rehacerDesdeAhora(s: Show, ahora: Ms): void {
    const fa = faseActual(s.programa, ahora);
    const desde = inicioDelSiguienteBloque(s.programa, fa.indice, fa.fase.ronda);
    this.rehacerElim(s, desde, { bloqueAbierto: this.bloqueSinCerrar(s, fa.fase) });
  }

  /**
   * Eliminación: rehace el programa desde `desde` (inicio del bloque siguiente).
   * Hacen falta tantas rondas como para dejar dos en juego; después, la remontada y el podio.
   */
  private rehacerElim(s: Show, desde: number, op: { repechajeDe?: string | null; bloqueAbierto?: boolean }): void {
    const previas = s.programa.fases.slice(0, desde);
    let bloque = Math.max(0, ...previas.map((f) => f.ronda));
    let n = Math.max(0, ...previas.filter((f) => f.juego === 'ronda' && f.tipo !== 'podio').map((f) => f.n));
    const nuevas: Fase[] = [];
    if (op.repechajeDe) nuevas.push(...bloqueRepechaje(this.config, ++bloque, op.repechajeDe));
    const quedan = s.activas.length - (op.bloqueAbierto ? 1 : 0);
    for (let i = 0; i < quedan - 2; i++) nuevas.push(...bloqueRonda(this.config, ++bloque, ++n, false));
    if (quedan >= 2) nuevas.push(...bloqueRemontada(this.config, ++bloque));
    nuevas.push(fasePodio(this.config, ++bloque));
    s.programa = reemplazarDesde(s.programa, desde, nuevas);
  }

  private cerrarBloque(s: Show, fv: Fase, indiceEntrando: number, ahora: Ms, hora: Ms): void {
    if (s.resultados.some((r) => r.ronda === fv.ronda)) return;
    const ids = s.bailarinas.map((b) => b.id);
    const juego = fv.juego;
    const reto = s.reto;
    const enJuego = juego === 'remontada' || juego === 'repechaje' ? (reto ? [reto.b] : []) : [...s.activas];

    // Factor de entrega: los taps de cada equipo se corrigen con la subida real del total.
    const factor = this.config.factorEntrega ? factorEntrega(s.likes) : 1;
    if (factor > 1) {
      for (const id of ids) {
        const extra = Math.round((s.tapsPts[id] ?? 0) * (factor - 1));
        if (extra <= 0) continue;
        s.puntos[id] = (s.puntos[id] ?? 0) + extra;
        s.tapsPts[id] = (s.tapsPts[id] ?? 0) + extra;
        for (const [uid, a] of Object.entries(s.aportes[id] ?? {})) {
          const suma = Math.round(a.tap * (factor - 1));
          a.tap += suma;
          const delShow = (s.aportesShow[id] ??= {});
          delShow[uid] = (delShow[uid] ?? 0) + suma;
        }
      }
    }

    const copia = (r: Record<string, number>) => Object.fromEntries(ids.map((id) => [id, r[id] ?? 0]));
    const puntos = copia(s.puntos);
    const resultado: ResultadoRonda = {
      ronda: fv.ronda,
      n: fv.n,
      juego,
      final: fv.final,
      enJuego,
      puntos,
      monedas: copia(s.monedas),
      regalos: copia(s.regalos),
      tapsPts: copia(s.tapsPts),
      taps: copia(s.tapsCrudos),
      factor,
      ganadora: null,
      serie: ceros(ids),
      mvps: Object.fromEntries(enJuego.map((id) => [id, this.mvpDe(s, id)])),
      wins: ceros(ids),
      eliminada: null,
      repechaje: false,
    };
    const wv = this.config.wv;

    if (juego === 'ronda') {
      const ganadora = unicaMaxima(enJuego, puntos);
      resultado.ganadora = ganadora;
      if (s.formato === 'rondas' && Math.max(0, ...enJuego.map((id) => puntos[id] ?? 0)) > 0) {
        const doble = fv.final && this.config.fd ? 2 : 1;
        resultado.serie = { ...resultado.serie, ...puntosDeSerie(puntos, enJuego, this.config.pp, doble) };
      }
      if (ganadora) resultado.wins[ganadora] = fv.final && s.formato === 'rondas' ? wv.f : wv.r;
      // Pronóstico del público.
      if (s.pronosticoBloque === fv.ronda) {
        const votos = Object.entries(s.pronosticos);
        const acertaron = ganadora ? votos.filter(([, id]) => id === ganadora).map(([uid]) => uid) : [];
        resultado.pronostico = { total: votos.length, aciertos: acertaron.length };
        for (const uid of acertaron) {
          const p = (s.profetas[uid] ??= { veces: 0, t: ahora });
          p.veces += 1;
          p.t = ahora;
        }
      }
    } else if (juego === 'taps') {
      const ganadora = unicaMaxima(enJuego, puntos);
      resultado.ganadora = ganadora;
      if (ganadora) {
        if (s.formato === 'rondas') resultado.serie[ganadora] = this.config.tapsRonda.pr;
        resultado.wins[ganadora] = wv.t;
      }
    } else if (reto) {
      const alcanzo = (puntos[reto.b] ?? 0) >= reto.meta;
      resultado.b = reto.b;
      resultado.rival = reto.rival;
      resultado.meta = reto.meta;
      resultado.alcanzo = alcanzo;
      if (alcanzo) {
        resultado.ganadora = reto.b;
        resultado.wins[reto.b] = juego === 'remontada' ? wv.m : wv.p;
      }
    }

    s.resultados.push(resultado);

    // Eliminación (desde la segunda ronda, mientras queden más de dos).
    if (juego === 'ronda' && s.formato === 'elim' && fv.n >= 2 && s.activas.length > 2) {
      const sale = this.candidataASalir(s, ahora);
      if (sale) {
        s.activas = s.activas.filter((x) => x !== sale);
        s.fuera.push(sale);
        resultado.eliminada = sale;
        const rp = this.config.repechaje;
        resultado.repechaje = rp.activo && s.repechajes < rp.n && s.activas.length > 2;
        if (resultado.repechaje) s.repechajes++;
      }
    }
    if (juego === 'remontada' && reto) s.campeonaElim = resultado.alcanzo ? reto.b : reto.rival;
    if (juego === 'repechaje' && reto && resultado.alcanzo) {
      s.fuera = s.fuera.filter((x) => x !== reto.b);
      s.activas = ids.filter((id) => id === reto.b || s.activas.includes(id));
    }

    for (const id of ids) s.winsShow[id] = (s.winsShow[id] ?? 0) + (resultado.wins[id] ?? 0);
    this.anotar?.({ tipo: 'ronda', show: s.id, resultado, hora });

    if (s.formato === 'elim') {
      const desde = inicioDelSiguienteBloque(s.programa, indiceEntrando, fv.ronda);
      if (juego === 'ronda') this.rehacerElim(s, desde, { repechajeDe: resultado.repechaje ? resultado.eliminada : null });
      else if (juego === 'repechaje' && resultado.alcanzo) this.rehacerElim(s, desde, {});
    }
  }

  /** Tabla de la serie: puntos de serie, luego trofeos, luego monedas reales. */
  tablaSerie(s: Show): Array<{ id: string; serie: number; trofeos: number; monedas: number }> {
    return s.bailarinas
      .map((b) => ({
        id: b.id,
        serie: Math.round(s.resultados.reduce((a, r) => a + (r.serie[b.id] ?? 0), 0) * 100) / 100,
        trofeos: s.resultados.filter((r) => r.juego === 'ronda' && r.ganadora === b.id).length,
        monedas: s.resultados.reduce((a, r) => a + (r.monedas[b.id] ?? 0), 0),
      }))
      .sort((a, b) => b.serie - a.serie || b.trofeos - a.trofeos || b.monedas - a.monedas);
  }

  private coronar(s: Show, hora: Ms): void {
    if (s.campeona) return;
    let id: string | null = null;
    if (s.formato === 'elim') {
      id = s.campeonaElim ?? (s.activas.length === 1 ? s.activas[0]! : null);
      const finalistas = id ? [id, ...s.activas.filter((x) => x !== id)] : [...s.activas];
      s.clasificacion = [...finalistas, ...[...s.fuera].reverse()];
    } else {
      const [a, b] = this.tablaSerie(s);
      if (a && a.serie > 0 && !(b && b.serie === a.serie && b.trofeos === a.trofeos && b.monedas === a.monedas)) id = a.id;
    }
    const bailarina = id ? s.bailarinas.find((x) => x.id === id) : undefined;
    if (!id || !bailarina) return;
    let mvp: { persona: Persona; puntos: number } | null = null;
    for (const [uid, puntos] of Object.entries(s.aportesShow[id] ?? {})) {
      if (puntos > 0 && (!mvp || puntos > mvp.puntos)) mvp = { persona: s.personas[uid] ?? { uid, apodo: 'Anónimo' }, puntos };
    }
    const wins = this.config.wv.s;
    s.campeona = { id, mvp, wins };
    s.winsShow[id] = (s.winsShow[id] ?? 0) + wins;
    this.anotar?.({ tipo: 'campeona', show: s.id, id, wins, hora });
  }

  /** Copia del show en curso para guardarla en disco (sobrevive a un reinicio del servidor). */
  exportarShow(): unknown {
    return this.show ? structuredClone(this.show) : null;
  }

  importarShow(datos: unknown): void {
    const s = datos as Show | null;
    if (!s || typeof s !== 'object' || !Array.isArray(s.bailarinas) || !s.programa || !Array.isArray(s.programa.fases)) return;
    // Shows guardados por versiones anteriores no traen los campos nuevos.
    if (!Array.isArray(s.activas) || !s.programa.fases.every((f) => typeof f.juego === 'string')) return;
    this.show = s;
  }

  // ------------------------------------------------------------ estado público

  publico(ahora: Ms): EstadoPublico {
    return {
      ahora,
      config: this.config,
      show: this.show ? this.vistaShow(this.show, ahora) : null,
      unidos: this.contarUnidos(),
    };
  }

  private contarUnidos(): number {
    const ids = new Set(this.lista.map((b) => b.id));
    let n = 0;
    for (const id of Object.values(this.uniones)) if (ids.has(id)) n++;
    return n;
  }

  private liderDe(s: Show, id: string): { persona: PersonaVista; puntos: number } | null {
    const mvp = this.mvpDe(s, id);
    return mvp ? { persona: vistaPersona(mvp.persona), puntos: mvp.puntos } : null;
  }

  private vistaShow(s: Show, ahora: Ms): ShowVista {
    const fa = faseActual(s.programa, ahora);
    const tabla = new Map(this.tablaSerie(s).map((x) => [x.id, x]));
    const acumulado = this.acumulados(s, true);
    const lugares = Math.max(0, this.config.burbujas.lugares - 1);
    const bailarinas: BailarinaVista[] = s.bailarinas.map((b) => {
      const lider = this.liderDe(s, b.id);
      const otras = (s.burbujas[b.id] ?? [])
        .filter((x) => x.uid !== lider?.persona.uid)
        .sort((x, y) => Number(y.regalo > 0) - Number(x.regalo > 0) || y.ultimo - x.ultimo);
      const efecto = (tipo: 'turbo' | 'congelar') =>
        s.efectos.find((e) => e.tipo === tipo && e.id === b.id && ahora >= e.desde && ahora < e.hasta)?.hasta ?? null;
      const tt = s.tapTap[b.id];
      const vista: BailarinaVista = {
        id: b.id,
        nombre: b.nombre,
        color: b.color,
        numero: s.numeros[b.id] ?? 0,
        puntos: s.puntos[b.id] ?? 0,
        puntosShow: s.resultados.reduce((a, r) => a + (r.puntos[b.id] ?? 0), 0),
        acumulado: acumulado[b.id] ?? 0,
        monedas: s.monedas[b.id] ?? 0,
        serie: tabla.get(b.id)?.serie ?? 0,
        trofeos: tabla.get(b.id)?.trofeos ?? 0,
        regalos: s.regalos[b.id] ?? 0,
        tapsPts: s.tapsPts[b.id] ?? 0,
        taps: s.tapsCrudos[b.id] ?? 0,
        activa: s.activas.includes(b.id),
        escudo: s.escudos[b.id] === true,
        turbo: efecto('turbo'),
        congelada: efecto('congelar'),
        tapTap: !!tt && tt.n * Math.max(0, 1 - (ahora - tt.t) / 2000) >= 40,
        lider,
        burbujas: otras.slice(0, lugares).map((x) => ({
          persona: vistaPersona(s.personas[x.uid] ?? { uid: x.uid, apodo: 'Anónimo' }),
          regalo: x.regalo,
          taps: x.taps,
        })),
        extra: Math.max(0, otras.length - lugares),
      };
      if (b.fotoId) vista.fotoId = b.fotoId;
      return vista;
    });

    const r = s.resultados[s.resultados.length - 1];
    const ultimo: ResultadoVista | null = r
      ? {
          ...r,
          mvps: Object.fromEntries(Object.entries(r.mvps).map(([id, m]) => [id, m ? { ...m, persona: vistaPersona(m.persona) } : null])),
        }
      : null;

    // Multiplicador para todas: ventana programada o asientos.
    let multiplicador: ShowVista['multiplicador'] = null;
    let x3Pronto: ShowVista['x3Pronto'] = null;
    const vx = this.config.vx;
    if (!fa.terminado && vx.activa && esFinalPuntuable(fa.fase)) {
      if (fa.restante <= vx.s * 1000) multiplicador = { x: vx.x, fuente: 'ventana', hasta: fa.fin };
      else if (fa.restante <= (vx.s + vx.av) * 1000) x3Pronto = { x: vx.x, en: fa.fin - vx.s * 1000 };
    }
    const a = s.asientos;
    if (a && a.lleno !== null && a.hasta !== null && ahora < a.hasta && (!multiplicador || this.config.asientos.x > multiplicador.x)) {
      multiplicador = { x: this.config.asientos.x, fuente: 'asientos', hasta: a.hasta };
    }

    const pronosticoAbierto =
      this.config.pronostico.activo &&
      (fa.fase.tipo === 'pausa' || fa.fase.tipo === 'prep') &&
      fa.fase.juego === 'ronda' &&
      s.pronosticoBloque === fa.fase.ronda;
    const votos: Record<string, number> = {};
    for (const id of Object.values(s.pronosticos)) votos[id] = (votos[id] ?? 0) + 1;

    const bloques: ShowVista['bloques'] = [];
    for (const f of s.programa.fases) {
      if (f.tipo === 'podio' || bloques.some((x) => x.ronda === f.ronda)) continue;
      bloques.push({ ronda: f.ronda, juego: f.juego, n: f.n, final: f.final });
    }

    return {
      id: s.id,
      formato: s.formato,
      fase: {
        tipo: fa.fase.tipo,
        ronda: fa.fase.ronda,
        n: fa.fase.n,
        juego: fa.fase.juego,
        ...(fa.fase.b ? { b: fa.fase.b } : {}),
        final: fa.fase.final,
        rondas: bloques.filter((x) => x.juego === 'ronda').length,
        indice: fa.indice,
        total: s.programa.fases.length,
        inicio: fa.inicio,
        fin: fa.fin,
        restante: fa.restante,
        transcurrido: fa.transcurrido,
        duracion: fa.fase.s * 1000,
        pausado: s.programa.pausadoEn !== null,
        terminado: s.terminado || fa.terminado,
      },
      bloques,
      bailarinas,
      ultimo,
      campeona: s.campeona
        ? {
            id: s.campeona.id,
            wins: s.campeona.wins,
            mvp: s.campeona.mvp ? { persona: vistaPersona(s.campeona.mvp.persona), puntos: s.campeona.mvp.puntos } : null,
          }
        : null,
      winsShow: { ...s.winsShow },
      flotantes: s.flotantes.map((f) => ({ ...f })),
      multiplicador,
      x3Pronto,
      asientos: a
        ? {
            n: a.n,
            ocupados: a.ocupados.map(vistaPersona),
            inicio: a.inicio,
            fin: a.fin,
            lleno: a.lleno,
            hasta: a.hasta,
            fallo: a.fallo,
            x: this.config.asientos.x,
          }
        : null,
      avisos: s.avisos.map((x) => ({ ...x })),
      pronostico:
        pronosticoAbierto || (this.config.pronostico.activo && Object.keys(s.pronosticos).length > 0 && fa.fase.juego === 'ronda')
          ? {
              abierto: pronosticoAbierto,
              n: fa.fase.n,
              final: fa.fase.final,
              total: Object.keys(s.pronosticos).length,
              votos,
              pf: this.config.pronostico.pf,
            }
          : null,
      profetas: Object.entries(s.profetas)
        .sort(([, x], [, y]) => y.veces - x.veces || x.t - y.t)
        .slice(0, 3)
        .map(([uid, p]) => ({ persona: vistaPersona(s.personas[uid] ?? { uid, apodo: 'Anónimo' }), veces: p.veces })),
      reto: s.reto
        ? {
            ...s.reto,
            puntos: s.puntos[s.reto.b] ?? 0,
            regalos: s.regalos[s.reto.b] ?? 0,
            tapsPts: s.tapsPts[s.reto.b] ?? 0,
            taps: s.tapsCrudos[s.reto.b] ?? 0,
          }
        : null,
      top: Object.entries(s.top)
        .sort(([, x], [, y]) => y.regalos - x.regalos || y.monedas - x.monedas)
        .slice(0, 5)
        .map(([uid, t]) => ({ persona: vistaPersona(s.personas[uid] ?? { uid, apodo: 'Anónimo' }), regalos: t.regalos, monedas: t.monedas })),
      fuera: [...s.fuera],
      clasificacion: s.clasificacion ? [...s.clasificacion] : null,
    };
  }
}
