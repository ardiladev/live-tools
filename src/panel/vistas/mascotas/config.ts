// =============================================================================
// vistas/mascotas/config.ts — Ajustes de "Mascotas de bailarinas" y configuración de su widget
//
// Se registra en sincronizar AL CARGAR; config() es PURA. De cada bailarina se guarda, por su id,
// solo lo de su mascota (nombre, aspecto y diamantes de antes); su nombre y su color salen del
// Registro. Una sin personalizar empieza con una especie distinta según su puesto en la lista.
// Claves en src/widgets/mascotas/config.ts.
// =============================================================================

import { aspectoDe, ESPECIES, normalizarAspecto, type Aspecto } from '../../../componentes/criatura/especies';
import type { EstadoPanel } from '../../../tipos/panel';
import { DESBLOQUEO, MAX_MASCOTAS, POR_EVOLUCION, SEGUNDOS_TURNO, type ConfigMascotas } from '../../../widgets/mascotas/config';
import { bailarinasActivas, ID_REGISTRO, type Bailarina } from '../../datos/bailarinas';
import { ajustesDe, idNubeDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { textoLimpio } from '../../utiles/piezas';

export const ID = 'mascotas';

export type AjustesMascotaBailarina = {
  nombre?: string;
  aspecto?: Aspecto;
  /** Diamantes que ya tenía antes de que el Registro empezara a anotar. */
  extra?: number;
  /** No sale en pantalla. */
  oculta?: boolean;
};

export type AjustesMascotas = {
  desbloqueo: number;
  porEvolucion: number;
  modo: 'to' | 'tu';
  segundos: number;
  ocultarHuevos: boolean;
  cifras: boolean;
  sonido: boolean;
  mascotas: Record<string, AjustesMascotaBailarina>;
};

export const POR_DEFECTO: AjustesMascotas = {
  desbloqueo: DESBLOQUEO,
  porEvolucion: POR_EVOLUCION,
  modo: 'to',
  segundos: SEGUNDOS_TURNO,
  ocultarHuevos: false,
  cifras: true,
  sonido: true,
  mascotas: {},
};

/** El aspecto de la mascota de una bailarina (`puesto` = su lugar entre las activas). */
export function aspectoBailarina(cfg: AjustesMascotas, id: string, puesto: number): Aspecto {
  const guardado = cfg.mascotas?.[id]?.aspecto;
  return guardado ? normalizarAspecto(guardado) : aspectoDe(ESPECIES[Math.max(0, puesto) % ESPECIES.length]!);
}

/** Las que salen en pantalla, con su puesto entre las activas. */
export const enPantalla = (cfg: AjustesMascotas, activas: readonly Bailarina[]): { b: Bailarina; puesto: number }[] =>
  activas.map((b, puesto) => ({ b, puesto })).filter(({ b }) => !cfg.mascotas?.[b.id]?.oculta).slice(0, MAX_MASCOTAS);

const alMenosUno = (v: unknown, si: number): number => (Number(v) >= 1 ? Math.round(Number(v)) : si);

export function configMascotas(estado: EstadoPanel): ConfigMascotas {
  const cfg = ajustesDe(estado, ID, POR_DEFECTO);
  return {
    rg: idNubeDe(estado, ID_REGISTRO),
    ud: alMenosUno(cfg.desbloqueo, DESBLOQUEO),
    pe: alMenosUno(cfg.porEvolucion, POR_EVOLUCION),
    mo: cfg.modo === 'tu' ? 'tu' : 'to',
    sg: alMenosUno(cfg.segundos, SEGUNDOS_TURNO),
    ho: cfg.ocultarHuevos ? 1 : 0,
    nd: cfg.cifras ? 1 : 0,
    s: cfg.sonido ? 1 : 0,
    b: enPantalla(cfg, bailarinasActivas(estado)).map(({ b, puesto }) => {
      const m = cfg.mascotas?.[b.id] ?? {};
      const extra = Math.max(0, Math.round(Number(m.extra) || 0));
      return {
        i: b.id, n: textoLimpio(b.nombre).slice(0, 24), c: b.color, nm: textoLimpio(m.nombre ?? '').slice(0, 24),
        ...(extra ? { x: extra } : {}),
        a: aspectoBailarina(cfg, b.id, puesto),
      };
    }),
  };
}

registrar(ID, {
  config: configMascotas,
  validar: (e) => (bailarinasActivas(e).length ? '' : 'Registra por lo menos una bailarina en Bailarinas → Registro.'),
});
