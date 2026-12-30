// =============================================================================
// vistas/bailarinas/config.ts — Configuración del widget "Registro de bailarinas" (registro.html)
//
// Se registra en sincronizar AL CARGAR; config() es PURA. Lleva las bailarinas activas (id,
// nombre y número), los equipos de VARIAS bailarinas que hay armados en los
// juegos (con su reloj, para que el regalo del equipo deje de unir gente cuando el juego
// termina), los precios del Buscador de regalos y las órdenes «pausa» (`ac`) y «LIVE nuevo»
// (`ro`). Las fotos NO van aquí (ver src/nucleo/fotos.ts). Claves en src/widgets/registro/config.ts.
// Desde el 2026-12-14 va en MODO NÚMERO (panel/datos/numeros.ts): cada bailarina lleva su número de
// la semana (`nu`), y van los relojes de las competencias (`cp`) y la hora de la última ronda (`so`). Los
// equipos (`eq`) quedan solo para la Subasta de canciones, que sigue con su regalo. El Show por rondas
// va aparte (`sw`): no tiene reloj de ronda.
// =============================================================================

import type { EstadoPanel } from '../../../tipos/panel';
import type { ConfigRegistro, EquipoConfigRegistro, ShowConfigRegistro } from '../../../widgets/registro/config';
import { bailarinasActivas, bailarinasDe, ID_REGISTRO, POR_DEFECTO_REGISTRO } from '../../datos/bailarinas';
import { ajustesDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { COMPETENCIAS_CON_NUMERO, horaSorteo, numerosVigentes, relojDe } from '../../datos/numeros';
import { rotacionGuardada } from '../../datos/zukaa';
import { textoLimpio } from '../../utiles/piezas';
import * as barraActivacion from '../barraActivacion/config';
import * as show from '../show/config';

export const ID = ID_REGISTRO;

/** Precios del Buscador de regalos { giftId: monedas }: para los regalos que TikTok manda sin precio. */
export function preciosDelCatalogo(estado: EstadoPanel): Record<string, number> {
  const precios: Record<string, number> = {};
  for (const r of Object.values(estado.regalos)) {
    if (r.giftId && Number(r.diamantes) > 0) precios[r.giftId] = Number(r.diamantes);
  }
  return precios;
}

/**
 * Los equipos con bailarinas de la Subasta de canciones (la única que sigue uniendo con un regalo):
 * quien envía el regalo de un equipo queda con sus bailarinas. Las demás competencias usan números.
 */
export function equiposDeVarias(estado: EstadoPanel): EquipoConfigRegistro[] {
  const lista: EquipoConfigRegistro[] = [];
  if (!estado.widgets[barraActivacion.ID_SUBASTA]) return lista; // la subasta, solo si se usa
  const sub = ajustesDe(estado, barraActivacion.ID_SUBASTA, barraActivacion.POR_DEFECTO_SUBASTA);
  const t = { ...sub.reloj, d: barraActivacion.duracionDe(sub) };
  for (const e of barraActivacion.enJuego(sub)) {
    const miembros = bailarinasDe(estado, e.bailarinas);
    const g = textoLimpio(e.giftId);
    if (miembros.length && g) lista.push({ g, v: Math.max(0, Number(e.valor) || 0), b: miembros.map((b) => b.id), t, sr: 1 });
  }
  return lista;
}

/** El Show por rondas, si se usa: cuándo empezó, quiénes juegan y el último «borrar uniones». */
export function showDelRegistro(estado: EstadoPanel): ShowConfigRegistro | null {
  if (!estado.widgets[show.ID]) return null;
  const a = ajustesDe(estado, show.ID, show.POR_DEFECTO);
  const lista = show.bailarinasDelShow(estado, a);
  if (lista.length < 2) return null; // con menos de 2, el show usa bailarinas de ejemplo
  const bu = Math.max(0, ...a.ordenes.filter((o) => o[1] === 'borrarUniones').map((o) => Number(o[0]) || 0));
  return { sh: Math.max(0, Number(a.inicio) || 0), b: lista.map((b) => b.id), ...(bu ? { bu } : {}) };
}

export function configRegistro(estado: EstadoPanel): ConfigRegistro {
  const cfg = ajustesDe(estado, ID, POR_DEFECTO_REGISTRO);
  const numeros = numerosVigentes(estado);
  const sw = showDelRegistro(estado);
  const zk = rotacionGuardada(estado);
  return {
    bl: bailarinasActivas(estado).map((b) => ({
      // (Sin `g` ni `v` desde el 2026-12-14: las bailarinas ya no tienen activador, se unen por número.)
      i: b.id, n: textoLimpio(b.nombre).slice(0, 40),
      ...(numeros[b.id] ? { nu: numeros[b.id] } : {}),
    })),
    eq: equiposDeVarias(estado),
    pr: preciosDelCatalogo(estado),
    ac: cfg.anotando ? 1 : 0,
    ro: cfg.ronda,
    nm: 1,
    cp: COMPETENCIAS_CON_NUMERO.map((id) => relojDe(estado, id)),
    so: horaSorteo(estado),
    ...(sw ? { sw } : {}),
    ...(zk ? { zk } : {}), // la rotación en solitario de Zukaa
  };
}

/** Problemas del registro (no impiden enviarlo). Con números, el activador ya no hace falta. */
export function problemasRegistro(_estado: EstadoPanel): string[] {
  return [];
}

registrar(ID, { config: configRegistro });
