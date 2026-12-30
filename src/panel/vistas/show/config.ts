// =============================================================================
// vistas/show/config.ts — Ajustes del «Show por rondas» y configuración de su widget (show.html)
//
// Se registra en sincronizar AL CARGAR; configShow() es PURA. Las claves del widget están en
// src/widgets/show/motor/config.ts. Lo propio del panel:
//   - las bailarinas del show se eligen con una palomita entre las del registro (sin elegir a
//     ninguna, juegan todas las activas, hasta 8); su número es el de la semana (numeros.ts);
//   - «Iniciar show» pone la hora de inicio (`inicio` → sh) y fija los números de la semana si ninguna
//     otra competencia está en curso; las demás órdenes (pausar, saltar, eliminar…) se agregan a
//     `ordenes` (→ o) con su hora y se suben a Supabase al instante;
//   - el simulador de público (`simulador` → si) solo lo usa la vista previa.
// Nada bloquea el envío: los problemas se avisan en la vista.
// Secciones: 1. Ajustes · 2. Configuración del widget · 3. Órdenes
// =============================================================================

import { CONFIG_INICIAL, MAX_BAILARINAS } from '../../../widgets/show/motor/motor';
import { MAX_ORDENES, type ConfigShow, type NombreOrden, type OrdenShow, type ReglasShow } from '../../../widgets/show/motor/config';
import type { Comodin, Config, TipoComodin } from '../../../widgets/show/motor/tipos';
import type { EstadoPanel } from '../../../tipos/panel';
import { bailarinasActivas, fotosDe, ID_REGISTRO, type Bailarina } from '../../datos/bailarinas';
import { ajustesDe, cambiarWidget, obtener, tieneIdNube } from '../../estado/almacen';
import { registrar, subir } from '../../estado/sincronizar';
import { claveLiga } from '../../datos/liga';
import { fijarAlIniciar, numerosVigentes, subirNumeros } from '../../datos/numeros';
import { textoLimpio } from '../../utiles/piezas';


// -----------------------------------------------------------------------------
// 1. Ajustes
// -----------------------------------------------------------------------------

export const ID = 'show' as const;

export interface AjusteComodin {
  activo: boolean;
  /** giftId del regalo que lo activa. */
  giftId: string;
  /** Segundos (turbo y congelar). */
  d: number;
}

export type AjustesShow = Omit<Config, 'bailarinas' | 'pp' | 'ocultos' | 'comodines'> & {
  /** Ids de las bailarinas del show, en orden ([] = todas las activas). */
  bailarinas: string[];
  /** Puntos de serie por puesto, como se escriben: «5, 3, 2, 1, 0». */
  pp: string;
  /** Personas ocultas: una por línea (@usuario, apodo o uid). */
  ocultos: string;
  comodines: Record<TipoComodin, AjusteComodin>;
  /** Hora (ms) en que empezó el show (0 = sin show). */
  inicio: number;
  /** Las últimas órdenes (ver src/widgets/show/motor/config.ts). */
  ordenes: OrdenShow[];
  /** Simulador de público en la vista previa (0 = apagado; 1 a 4). */
  simulador: number;
};

const { bailarinas: _b, pp: _pp, ocultos: _o, comodines: _c, ...REGLAS_INICIALES } = CONFIG_INICIAL;

export const POR_DEFECTO: AjustesShow = {
  ...REGLAS_INICIALES,
  bailarinas: [],
  pp: CONFIG_INICIAL.pp.join(', '),
  ocultos: '',
  comodines: {
    turbo: { activo: false, giftId: '5660', d: 20 },
    escudo: { activo: false, giftId: '6267', d: 20 },
    congelar: { activo: false, giftId: '7168', d: 10 },
  },
  inicio: 0,
  ordenes: [],
  simulador: 0,
};

/** Las bailarinas del show (las elegidas que siguen activas o, sin elegir, todas las activas). */
export function bailarinasDelShow(estado: EstadoPanel, a: Pick<AjustesShow, 'bailarinas'>): Bailarina[] {
  const activas = bailarinasActivas(estado);
  const elegidas = a.bailarinas.map((id) => activas.find((b) => b.id === id)).filter((b): b is Bailarina => Boolean(b));
  return (elegidas.length ? elegidas : activas).slice(0, MAX_BAILARINAS);
}

/** «5, 3, 2, 1, 0» → [5, 3, 2, 1, 0] (lo que no es número se salta; decimales con punto: 2.5). */
export const leerPuntosSerie = (texto: string): number[] =>
  String(texto ?? '').split(/[,;\s]+/).filter(Boolean).map(Number)
    .filter((x) => Number.isFinite(x) && x >= 0).slice(0, MAX_BAILARINAS);

/** Las personas ocultas, una por línea (o separadas por comas). */
export const leerOcultos = (texto: string): string[] =>
  String(texto ?? '').split(/[\n,]/).map((x) => x.trim()).filter(Boolean).slice(0, 100);

/** Los comodines activos, para el motor. */
export function comodinesDe(a: Pick<AjustesShow, 'comodines'>): Comodin[] {
  return (Object.entries(a.comodines) as [TipoComodin, AjusteComodin][])
    .filter(([, c]) => c.activo && /^\d{1,20}$/.test(textoLimpio(c.giftId)))
    .map(([k, c]) => ({ k, g: textoLimpio(c.giftId), d: Math.max(1, Math.round(Number(c.d) || 1)) }));
}


// -----------------------------------------------------------------------------
// 2. Configuración del widget
// -----------------------------------------------------------------------------

/** Precios del Buscador de regalos { giftId: monedas }: para los regalos que TikTok manda sin precio. */
function preciosDelCatalogo(estado: EstadoPanel): Record<string, number> {
  const precios: Record<string, number> = {};
  for (const r of Object.values(estado.regalos)) {
    if (r.giftId && Number(r.diamantes) > 0) precios[r.giftId] = Number(r.diamantes);
  }
  return precios;
}

export function configShow(estado: EstadoPanel): ConfigShow {
  const a = ajustesDe(estado, ID, POR_DEFECTO);
  const numeros = numerosVigentes(estado);
  const b = bailarinasDelShow(estado, a).map((x) => {
    const [f] = fotosDe([x]);
    return { i: x.id, n: textoLimpio(x.nombre).slice(0, 24) || 'Bailarina', c: x.color, nu: numeros[x.id] ?? 0, ...(f ? { f } : {}) };
  });
  const cf: Partial<ReglasShow> = {
    formato: a.formato,
    rondas: a.rondas,
    dur: a.dur,
    lx: a.lx,
    pp: leerPuntosSerie(a.pp),
    fd: a.fd,
    wv: a.wv,
    burbujas: a.burbujas,
    mvp: a.mvp,
    ocultos: leerOcultos(a.ocultos),
    ordenarBarra: a.ordenarBarra,
    vx: a.vx,
    asientos: a.asientos,
    tapsRonda: a.tapsRonda,
    comodines: comodinesDe(a),
    pronostico: a.pronostico,
    repechaje: a.repechaje,
    factorEntrega: a.factorEntrega,
  };
  return {
    b,
    cf,
    sh: Math.max(0, Number(a.inicio) || 0),
    o: a.ordenes.slice(-MAX_ORDENES),
    pr: preciosDelCatalogo(estado),
    ...(a.simulador ? { si: a.simulador } : {}),
    ...claveLiga(estado), // Liga de la semana (panel/datos/liga.ts)
  };
}

/** Problemas de la configuración (no impiden enviarla). */
export function problemas(estado: EstadoPanel, a: AjustesShow): string[] {
  const lista: string[] = [];
  const n = bailarinasDelShow(estado, a).length;
  if (n < 2) lista.push('Hacen falta al menos 2 bailarinas activas (Bailarinas → Registro): sin ellas, el show usa bailarinas de ejemplo.');
  if (a.bailarinas.length > MAX_BAILARINAS) lista.push(`Entran hasta ${MAX_BAILARINAS} bailarinas: las demás no juegan.`);
  if (!leerPuntosSerie(a.pp).length) lista.push('Los puntos de serie por puesto están vacíos: se usan 5, 3, 2, 1, 0.');
  const ids = comodinesDe(a).map((c) => c.g);
  if (new Set(ids).size < ids.length) lista.push('Dos comodines usan el mismo regalo: solo funcionará el primero.');
  return lista;
}

registrar(ID, { config: configShow });


// -----------------------------------------------------------------------------
// 3. Órdenes (se suben al instante)
// -----------------------------------------------------------------------------

/** La hora de una orden nueva: siempre mayor que la anterior (el widget aplica cada una una vez). */
function horaNueva(a: Pick<AjustesShow, 'ordenes' | 'inicio'>): number {
  const ultima = Math.max(Number(a.inicio) || 0, ...a.ordenes.map((o) => Number(o[0]) || 0));
  return Math.max(Date.now(), ultima + 1);
}

/** El Registro de bailarinas anota según el show: se entera al mismo tiempo que OBS. */
function subirConRegistro(): void {
  void subir(ID);
  if (tieneIdNube(obtener(), ID_REGISTRO)) void subir(ID_REGISTRO);
}

/** Manda una orden al show (pausar, saltar, eliminar a una…). */
export function ordenar(c: NombreOrden, id?: string): void {
  cambiarWidget(ID, POR_DEFECTO, (a) => {
    const t = horaNueva(a);
    a.ordenes = [...a.ordenes, (id ? [t, c, id] : [t, c]) as OrdenShow].slice(-MAX_ORDENES);
  });
  subirConRegistro();
}

/** Empieza un show nuevo desde cero (con los números de la semana). */
export function iniciarShow(): void {
  const fijados = fijarAlIniciar(ID);
  cambiarWidget(ID, POR_DEFECTO, (a) => {
    a.inicio = horaNueva(a);
  });
  subirConRegistro();
  if (fijados) subirNumeros(ID);
}

/** Quita el show de la pantalla. */
export function terminarShow(): void {
  cambiarWidget(ID, POR_DEFECTO, (a) => { a.inicio = 0; });
  subirConRegistro();
}

/** El show tiene sus reglas de fábrica (no toca las bailarinas elegidas ni el show en curso). */
export function reglasDeFabrica(): void {
  const { bailarinas, inicio, ordenes, simulador } = ajustesDe(obtener(), ID, POR_DEFECTO);
  cambiarWidget(ID, POR_DEFECTO, (a) => {
    Object.assign(a, structuredClone(POR_DEFECTO), { bailarinas, inicio, ordenes, simulador });
  });
}
