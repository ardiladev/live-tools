// =============================================================================
// vistas/barraActivacion/config.ts — Ajustes de la "Barra de activación" y configuración de su widget
//
// Se registra en sincronizar AL CARGAR; config() es PURA. Se guardan siempre los 4 equipos
// (la clave se llama `barras` desde la primera versión); al widget van solo los que están en
// juego. Nada bloquea el envío: si bloqueara, el reloj tampoco llegaría a OBS. Los problemas se
// avisan en la vista. (Port de las secciones 1 y 2 de legado/js/panel/vistas/activacion.js.)
// Subasta de canciones (fase 4; desde el 2026-11-29 una vista propia, #/subasta, con el mismo
// activacion.html y `md: 'subasta'`): cada equipo es una canción; su título va en `tituloSubasta`.
// Desde el 2026-12-14 la Barra va siempre en MODO NÚMERO (panel/datos/numeros.ts): el público se une
// escribiendo en el chat el número de una bailarina del equipo. La Subasta sigue con su regalo.
// =============================================================================

import type { EstadoPanel } from '../../../tipos/panel';
import type { RelojRonda } from '../../../tipos/reloj';
import type { ConfigBarraActivacion } from '../../../widgets/barraActivacion/config';
import { claveFotos, completarParticipante } from '../../datos/bailarinas';
import {
  claveConteo, claveFinal, claveHoraFeliz, clavePalabras, palabrasEquipo, type AjustesConteo, type AjustesFinal,
} from '../../datos/modulos';
import { CLAVE_MODO_NUMERO, claveNumeros } from '../../datos/numeros';
import { claveBailarinas, claveLiga } from '../../datos/liga';
import { idColaDe } from '../cola/compartido';
import { ajustesDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { acotarDuracion, textoLimpio } from '../../utiles/piezas';

export const ID = 'activacion';
export const ID_SUBASTA = 'subasta';
export type IdBarraActivacion = typeof ID | typeof ID_SUBASTA;
export const MAX_NOMBRE = 24;
export const CANTIDADES = [2, 3, 4] as const;

export type EquipoAjustes = {
  nombre: string;
  /** ID del regalo activador. */
  giftId: string;
  /** Nombre del activador (del Buscador de regalos). */
  regalo: string;
  /** Monedas del activador si TikTok no manda el precio. */
  valor: number;
  color: string;
  /** Bailarinas del equipo (Bailarinas en juego). Con una, el equipo toma sus datos; ver panel/datos/bailarinas.ts. */
  bailarinas?: string[];
};

export type AjustesBarraActivacion = {
  sonido: boolean;
  /** Equipos (cuadrantes) en juego: 2, 3 o 4. */
  cantidad: number;
  /** Cambia al reiniciar: el widget pone monedas y equipos en 0. */
  ronda: number;
  /** Segundos de la ronda. */
  duracion: number;
  reloj: RelojRonda;
  /** Los 4 equipos. */
  barras: EquipoAjustes[];
  /** Título del tablero (solo la Subasta de canciones). */
  tituloSubasta?: string;
} & AjustesConteo & AjustesFinal;

export const TITULO_SUBASTA = 'Subasta de canciones';
export const esSubasta = (id: IdBarraActivacion): boolean => id === ID_SUBASTA;

export const POR_DEFECTO: AjustesBarraActivacion = {
  sonido: true,
  cantidad: 4,
  ronda: 0,
  duracion: 180,
  reloj: { e: 'listo', fin: 0, r: 0 },
  barras: [
    { nombre: 'Rosas', giftId: '5655', regalo: 'Rose', valor: 1, color: '#D4AF37' },
    { nombre: 'Corazones', giftId: '5487', regalo: 'Finger Heart', valor: 5, color: '#C9CDD4' },
    { nombre: 'Ramos', giftId: '5780', regalo: 'Bouquet Flower', valor: 30, color: '#B87333' },
    { nombre: 'Capibaras', giftId: '17490', regalo: 'Capybara', valor: 0, color: '#8FB9A8' },
  ],
};

/** La Subasta de canciones empieza con canciones en vez de equipos de regalos. */
export const POR_DEFECTO_SUBASTA: AjustesBarraActivacion = {
  ...POR_DEFECTO,
  barras: POR_DEFECTO.barras.map((b, i) => ({ ...b, nombre: ['Salsa', 'Bachata', 'Reggaetón', 'Merengue'][i] ?? b.nombre })),
};

/** Los ajustes de fábrica de cada vista. */
export const POR_DEFECTO_DE: Record<IdBarraActivacion, AjustesBarraActivacion> = { activacion: POR_DEFECTO, subasta: POR_DEFECTO_SUBASTA };

/** Cuántos equipos están en juego (lo guardado, si es 2, 3 o 4). */
export const cantidadDe = (a: AjustesBarraActivacion): number =>
  ((CANTIDADES as readonly unknown[]).includes(a.cantidad) ? a.cantidad : POR_DEFECTO.cantidad);

/** Los equipos en juego. */
export const enJuego = (a: AjustesBarraActivacion): EquipoAjustes[] => a.barras.slice(0, cantidadDe(a));

/** La duración de la ronda (segundos), acotada. */
export const duracionDe = (a: AjustesBarraActivacion): number => acotarDuracion(a.duracion, POR_DEFECTO.duracion);

/** Precios del Buscador de regalos { giftId: monedas }: para los regalos que TikTok manda sin precio. */
function preciosDelCatalogo(estado: EstadoPanel): Record<string, number> {
  const precios: Record<string, number> = {};
  for (const r of Object.values(estado.regalos)) {
    if (r.giftId && Number(r.diamantes) > 0) precios[r.giftId] = Number(r.diamantes);
  }
  return precios;
}

export function configBarraActivacion(estado: EstadoPanel, id: IdBarraActivacion = ID): ConfigBarraActivacion {
  const cfg = ajustesDe(estado, id, POR_DEFECTO_DE[id]);
  const catalogo = estado.regalos;
  if (!esSubasta(id)) return configBarra(estado, cfg);
  const eq = enJuego(cfg).map((equipo, i) => {
    const b = completarParticipante(estado, equipo, equipo.bailarinas);
    return {
      n: textoLimpio(b.nombre).slice(0, MAX_NOMBRE) || `Equipo ${i + 1}`,
      g: textoLimpio(b.giftId),
      v: Math.max(0, Number(b.valor) || 0),
      c: b.color,
      img: catalogo[textoLimpio(b.giftId)]?.imagen || '', // la imagen sale del Buscador de regalos
      ...claveFotos(b.fotos),
      ...clavePalabras(cfg, palabrasEquipo(i, b.nombre, b.miembros)),
    };
  });
  return {
    eq, pr: preciosDelCatalogo(estado), ro: cfg.ronda, s: cfg.sonido ? 1 : 0, t: { ...cfg.reloj, d: duracionDe(cfg) },
    ...claveConteo(cfg), // módulos: solo si se cambiaron
    ...claveFinal(cfg, cfg.castigoACola ? idColaDe(estado) : ''),
    ...(esSubasta(id) ? { md: 'subasta' as const, ti: textoLimpio(cfg.tituloSubasta ?? TITULO_SUBASTA).slice(0, 40) } : {}),
  };
}

/** La Barra de activación, en modo número: sin regalos activadores (cada equipo lleva sus números). */
function configBarra(estado: EstadoPanel, cfg: AjustesBarraActivacion): ConfigBarraActivacion {
  const eq = enJuego(cfg).map((equipo, i) => {
    const b = completarParticipante(estado, equipo, equipo.bailarinas);
    return {
      n: textoLimpio(b.nombre).slice(0, MAX_NOMBRE) || `Equipo ${i + 1}`,
      c: b.color,
      ...claveFotos(b.fotos),
      ...claveNumeros(estado, b.miembros.map((x) => x.id)),
      ...claveBailarinas(b.miembros.map((x) => x.id)),
    };
  });
  return {
    eq, pr: preciosDelCatalogo(estado), ro: cfg.ronda, s: cfg.sonido ? 1 : 0, t: { ...cfg.reloj, d: duracionDe(cfg) },
    ...CLAVE_MODO_NUMERO,
    ...claveLiga(estado), // Liga de la semana (panel/datos/liga.ts)
    ...claveConteo({ ...cfg, chat: false }), // el chat ya es la forma de unirse (con el número)
    ...claveFinal(cfg, cfg.castigoACola ? idColaDe(estado) : ''),
  };
}

/** Problemas de la configuración (no impiden enviarla). */
export function problemas(a: AjustesBarraActivacion, estado?: EstadoPanel): string[] {
  const lista: string[] = [];
  const vistos = new Map<string, number>();
  enJuego(a).map((b) => (estado ? completarParticipante(estado, b, b.bailarinas) : b)).forEach((b, i) => {
    const id = textoLimpio(b.giftId);
    const anterior = vistos.get(id);
    if (!id) lista.push(`El equipo ${i + 1} no tiene regalo activador: nadie podrá unirse a él.`);
    else if (anterior !== undefined) lista.push(`Los equipos ${anterior + 1} y ${i + 1} tienen el mismo activador (${id}): solo funcionará el ${anterior + 1}.`);
    else vistos.set(id, i);
  });
  return lista;
}

for (const id of [ID, ID_SUBASTA] as const) {
  registrar(id, { config: (estado) => ({ ...configBarraActivacion(estado, id), ...claveHoraFeliz(estado) }) }); // + Hora feliz (panel/datos/modulos.ts)
}
