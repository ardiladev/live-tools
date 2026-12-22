// =============================================================================
// nucleo/escena.ts — La escena única: varias dinámicas en UNA sola URL de LIVE Studio / OBS
//
// La escena (escena.html, src/widgets/escena/) ocupa toda la pantalla y contiene cada dinámica
// encendida en un recuadro (<iframe>) con la página de siempre (batalla.html, meta.html…), en
// la posición y el tamaño que se eligen arrastrando en el panel (Superposiciones → Escena).
// La escena tiene LA única conexión con el LIVE y le pasa cada evento a cada recuadro.
//
// Este módulo es puro (sin React ni DOM) y lo comparten la escena y el panel:
//   1. La configuración de la escena (claves cortas, como los demás widgets)
//   2. La URL de cada recuadro
//   3. El buzón: los eventos que llegan mientras un recuadro todavía está cargando
// =============================================================================

import type { EventoLive } from '../tipos/eventos';
import { codificar } from './configUrl';
import type { ConfigBase, ConfigWidget } from '../tipos/widgets';


// -----------------------------------------------------------------------------
// 1. Configuración
// -----------------------------------------------------------------------------

/** Una dinámica dentro de la escena. Posición y tamaño en % del lienzo (0–100). */
export interface CapaEscena {
  /** Id de la dinámica en el panel (el mismo de sus ajustes: 'batalla', 'meta-likes'…). */
  i: string;
  /** Página del widget ('batalla.html'). */
  a: string;
  /** Su identificador en Supabase (la configuración llega sola, como en su fuente suelta)… */
  w?: string;
  /** …o, sin Supabase, toda su configuración. */
  cf?: ConfigWidget;
  x: number;
  y: number;
  an: number;
  al: number;
  /** Capa: las más altas tapan a las más bajas. */
  z?: number;
  /** 1 = oculta: no se ve, pero sigue recibiendo el LIVE (sigue contando). */
  h?: 1;
}

export interface ConfigEscena extends ConfigBase {
  c?: CapaEscena[];
}

/** Las páginas que pueden ir en la escena: solo un nombre de archivo .html de este mismo sitio. */
const PAGINA_VALIDA = /^[a-z0-9-]+\.html$/;

/** Tamaño mínimo de un recuadro (% del lienzo). */
export const MINIMO_CAPA = 3;

const acotar = (n: unknown, min: number, max: number, siFalta: number): number => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : siFalta;
};

/** Las capas válidas de una configuración, ordenadas de la de más abajo a la de más arriba. */
export function capasDe(config: ConfigEscena | null | undefined): CapaEscena[] {
  const lista = Array.isArray(config?.c) ? config.c : [];
  const vistas = new Set<string>();
  const capas: CapaEscena[] = [];
  for (const capa of lista) {
    if (!capa || typeof capa !== 'object') continue;
    const i = String(capa.i || '');
    const a = String(capa.a || '');
    if (!i || vistas.has(i) || !PAGINA_VALIDA.test(a) || a === 'escena.html') continue;
    vistas.add(i);
    const an = acotar(capa.an, MINIMO_CAPA, 100, 40);
    const al = acotar(capa.al, MINIMO_CAPA, 100, 40);
    capas.push({
      i,
      a,
      ...(capa.w ? { w: String(capa.w) } : {}),
      ...(capa.cf && typeof capa.cf === 'object' ? { cf: capa.cf } : {}),
      x: acotar(capa.x, 0, 100 - an, 0),
      y: acotar(capa.y, 0, 100 - al, 0),
      an,
      al,
      z: acotar(capa.z, 0, 999, 0),
      ...(capa.h ? { h: 1 as const } : {}),
    });
  }
  // sort es estable: con la misma capa, queda el orden de la lista.
  return capas.sort((a, b) => (a.z || 0) - (b.z || 0));
}

/** Cuánto dura el desvanecido al encender, apagar, ocultar o mostrar una dinámica. */
export const DESVANECIDO_MS = 300;

/** Una capa en pantalla. `sale`: ya se apagó y se está desvaneciendo. */
export interface CapaMontada {
  capa: CapaEscena;
  sale: boolean;
}

/**
 * Las capas en pantalla al llegar otra lista: las nuevas y, saliendo, las que ya no están. Si una
 * que salía se vuelve a encender a tiempo, sigue siendo la misma (no se recarga).
 */
export function montarCapas(antes: readonly CapaMontada[], nuevas: readonly CapaEscena[]): CapaMontada[] {
  const encendidas = new Set(nuevas.map((c) => c.i));
  return [
    ...nuevas.map((capa) => ({ capa, sale: false })),
    ...antes.filter((m) => !encendidas.has(m.capa.i)).map((m) => ({ capa: m.capa, sale: true })),
  ];
}


// -----------------------------------------------------------------------------
// 2. URL de cada recuadro
// -----------------------------------------------------------------------------

/**
 * La dirección del widget dentro de la escena (relativa a escena.html). Lleva ?escena=1 (no se
 * conecta por su cuenta) y, en la vista previa del panel, ?prueba=1 (no guarda nada).
 * En el #c= va el usuario y el identificador `w` (o toda su configuración, sin Supabase);
 * nunca la clave de Euler: el recuadro no la necesita.
 */
export function direccionCapa(capa: CapaEscena, { usuario = '', prueba = false }: { usuario?: string; prueba?: boolean } = {}): string {
  const parametros = new URLSearchParams({ escena: '1' });
  if (prueba) parametros.set('prueba', '1');
  const datos: ConfigWidget = capa.w
    ? { u: usuario, w: capa.w }
    : { ...(capa.cf || {}), u: usuario };
  if (!usuario) delete datos.u;
  return `${capa.a}?${parametros}#c=${codificar(datos)}`;
}


// -----------------------------------------------------------------------------
// 3. Buzón de eventos
// -----------------------------------------------------------------------------
// Un recuadro recién encendido tarda un momento en cargar. Lo que llega mientras tanto se guarda
// y se le entrega apenas avisa que está listo: así no se pierde ningún regalo. Solo se guardan
// los últimos BUZON_MAXIMO eventos y de hace menos de BUZON_VIGENCIA_MS (un recuadro que no
// carga no puede llenar la memoria).

export const BUZON_MAXIMO = 400;
export const BUZON_VIGENCIA_MS = 30000;

export interface Buzon {
  /** Guarda un evento (con la hora de llegada). */
  guardar(evento: EventoLive, ahora?: number): void;
  /** Saca todo lo vigente, en orden de llegada, y deja el buzón vacío. */
  vaciar(ahora?: number): EventoLive[];
  readonly cantidad: number;
}

export function crearBuzon(maximo = BUZON_MAXIMO, vigenciaMs = BUZON_VIGENCIA_MS): Buzon {
  let cola: Array<{ evento: EventoLive; t: number }> = [];
  return {
    guardar(evento, ahora = Date.now()) {
      cola.push({ evento, t: ahora });
      if (cola.length > maximo) cola = cola.slice(cola.length - maximo);
    },
    vaciar(ahora = Date.now()) {
      const vigentes = cola.filter((x) => ahora - x.t <= vigenciaMs).map((x) => x.evento);
      cola = [];
      return vigentes;
    },
    get cantidad() { return cola.length; },
  };
}
