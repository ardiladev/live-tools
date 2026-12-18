// =============================================================================
// vistas/escena/config.ts — Ajustes de la escena única y configuración de su widget (escena.html)
//
// Se guarda, por dinámica, su caja (x, y, an, al en % del lienzo), su capa `z`, si está
// encendida y si está oculta. Apagar una dinámica NO borra su caja: al volver a encenderla
// aparece donde la dejaste. config() es PURA y se registra en sincronizar AL CARGAR.
//
// Al widget le llega `c`: solo las encendidas, con su página y su identificador de Supabase
// (`w`, el MISMO de su fuente suelta: misma configuración, mismo estilo, mismo progreso).
// Sin Supabase (o si todavía no tiene identificador) va toda su configuración (`cf`).
//
// Secciones: 1. Ajustes · 2. Configuración del widget · 3. Órdenes (encender, apagar, capas…)
// =============================================================================

import type { Draft } from 'immer';
import type { CapaEscena, ConfigEscena } from '../../../nucleo/escena';
import { nubeActiva } from '../../../nucleo/nube';
import type { EstadoPanel } from '../../../tipos/panel';
import { ajustesDe, asegurarIdNube, cambiarWidget, idNubeDe } from '../../estado/almacen';
import { configDe, registrar, subir } from '../../estado/sincronizar';
import { DINAMICAS } from './catalogo';
import { acotarCaja, cajaInicial, type Caja, type Lienzo } from './geometria';

export const ID_ESCENA = 'escena';


// -----------------------------------------------------------------------------
// 1. Ajustes
// -----------------------------------------------------------------------------

export interface CapaGuardada extends Caja {
  activa: boolean;
  oculta: boolean;
  z: number;
}

export type AjustesEscena = {
  /** Forma de la pantalla del LIVE (solo para el editor: la escena ocupa toda la fuente). */
  lienzo: Lienzo;
  /** Por id de dinámica: se conservan también las apagadas (recuerdan su caja). */
  capas: Record<string, CapaGuardada>;
};

export const POR_DEFECTO: AjustesEscena = { lienzo: 'vertical', capas: {} };

export const ajustesEscena = (estado: EstadoPanel): AjustesEscena => ajustesDe(estado, ID_ESCENA, POR_DEFECTO);

/** Las encendidas, de la de más abajo a la de más arriba. */
export function capasEncendidas(a: AjustesEscena): Array<[string, CapaGuardada]> {
  return Object.entries(a.capas)
    .filter(([id, c]) => c?.activa && DINAMICAS.has(id))
    .sort(([ia, a1], [ib, b1]) => (a1.z || 0) - (b1.z || 0) || ia.localeCompare(ib));
}


// -----------------------------------------------------------------------------
// 2. Configuración del widget
// -----------------------------------------------------------------------------

/** Una capa tal como la recibe la escena. `caja` permite dibujar otra posición (mientras se arrastra). */
export function capaParaEscena(estado: EstadoPanel, id: string, guardada: CapaGuardada, caja: Caja = guardada): CapaEscena | null {
  const dinamica = DINAMICAS.get(id);
  if (!dinamica) return null;
  const w = nubeActiva() ? idNubeDe(estado, id) : '';
  return {
    i: id,
    a: dinamica.archivo,
    ...(w ? { w } : { cf: configDe(id, estado) }),
    ...acotarCaja(caja),
    z: Math.max(0, Math.round(Number(guardada.z) || 0)),
    ...(guardada.oculta ? { h: 1 as const } : {}),
  };
}

export function configEscena(estado: EstadoPanel, cajas: Readonly<Record<string, Caja>> = {}): ConfigEscena {
  const capas = capasEncendidas(ajustesEscena(estado))
    .map(([id, c]) => capaParaEscena(estado, id, c, cajas[id] || c))
    .filter((c): c is CapaEscena => Boolean(c));
  return { c: capas };
}

registrar(ID_ESCENA, { config: (estado) => configEscena(estado) });


// -----------------------------------------------------------------------------
// 3. Órdenes
// -----------------------------------------------------------------------------
// Cada orden se guarda (sincronizar la sube sola) y además se sube YA: en el LIVE se nota al instante.

const cambiarEscena = (receta: (a: Draft<AjustesEscena>) => void): void => cambiarWidget(ID_ESCENA, POR_DEFECTO, receta);
const subirEscena = (): void => { void subir(ID_ESCENA); };
const capaMasAlta = (a: Draft<AjustesEscena> | AjustesEscena): number =>
  Math.max(0, ...Object.values(a.capas).map((c) => Number(c?.z) || 0));

/**
 * Enciende una dinámica. La primera vez aparece con el tamaño de su vista previa, en el primer
 * lugar libre y encima de las demás; después, donde la dejaste. Primero se sube SU configuración (la escena la
 * lee de Supabase con su identificador) y luego la de la escena.
 */
export function encender(id: string): void {
  const dinamica = DINAMICAS.get(id);
  if (!dinamica) return;
  if (nubeActiva()) asegurarIdNube(id);
  cambiarEscena((a) => {
    const actual = a.capas[id];
    if (actual) {
      actual.activa = true;
      return;
    }
    const encendidas = Object.values(a.capas).filter((c) => c?.activa);
    a.capas[id] = {
      ...cajaInicial(dinamica.forma, a.lienzo, encendidas, dinamica.invisible),
      activa: true,
      oculta: false,
      z: capaMasAlta(a) + 1,
    };
  });
  if (nubeActiva()) void subir(id).then(() => subir(ID_ESCENA));
}

/** Apaga una dinámica: sale de la escena, pero su caja queda guardada para la próxima vez. */
export function apagar(id: string): void {
  cambiarEscena((a) => { if (a.capas[id]) a.capas[id].activa = false; });
  subirEscena();
}

/** Oculta (sigue contando, no se ve) o vuelve a mostrar. */
export function ocultar(id: string, oculta: boolean): void {
  cambiarEscena((a) => { if (a.capas[id]) a.capas[id].oculta = oculta; });
  subirEscena();
}

/**
 * Deja la caja nueva. Al soltar después de arrastrar (`ya`) se sube al instante; con las flechas o
 * los números, sincronizar la sube sola un momento después de la última tecla.
 */
export function fijarCaja(id: string, caja: Caja, { ya = false }: { ya?: boolean } = {}): void {
  const limpia = acotarCaja(caja);
  cambiarEscena((a) => { if (a.capas[id]) Object.assign(a.capas[id], limpia); });
  if (ya) subirEscena();
}

/**
 * Sube o baja una capa un lugar entre las encendidas (`hasta` = 'frente' | 'fondo' la lleva al
 * extremo). Las capas se renumeran 1, 2, 3… para que no crezcan sin fin.
 */
export function cambiarCapa(id: string, hacia: 'arriba' | 'abajo' | 'frente' | 'fondo'): void {
  cambiarEscena((a) => {
    const orden = capasEncendidas(a as AjustesEscena).map(([x]) => x);
    const i = orden.indexOf(id);
    if (i < 0) return;
    orden.splice(i, 1);
    const destino = hacia === 'frente' ? orden.length
      : hacia === 'fondo' ? 0
        : hacia === 'arriba' ? Math.min(orden.length, i + 1) : Math.max(0, i - 1);
    orden.splice(destino, 0, id);
    orden.forEach((x, n) => { const c = a.capas[x]; if (c) c.z = n + 1; });
  });
  subirEscena();
}

export function cambiarLienzo(lienzo: Lienzo): void {
  cambiarEscena((a) => { a.lienzo = lienzo; });
}
