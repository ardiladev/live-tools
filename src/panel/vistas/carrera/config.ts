// =============================================================================
// vistas/carrera/config.ts — Ajustes de la "Carrera de regalos" y configuración de su widget
//
// Se registra en sincronizar AL CARGAR el módulo, para que los cambios en vivo funcionen con
// o sin la vista abierta. config() y validar() son PURAS: solo leen el estado que reciben.
// Las claves cortas del widget están en src/widgets/carrera/config.ts.
// Desde el 2026-12-14 va siempre en MODO NÚMERO (panel/datos/numeros.ts): cada integrante lleva el número
// de su bailarina y el público se une escribiéndolo en el chat; el regalo ya no se manda.
// (Port de las secciones 1 y 2 de legado/js/panel/vistas/carrera.js.)
// =============================================================================

import { idAleatorio } from '../../../nucleo/nube';
import type { EstadoPanel } from '../../../tipos/panel';
import type { RelojRonda } from '../../../tipos/reloj';
import { MAX_INTEGRANTES, type ConfigCarrera } from '../../../widgets/carrera/config';
import { claveFotos, completarParticipante } from '../../datos/bailarinas';
import { claveHoraFeliz } from '../../datos/modulos';
import { CLAVE_MODO_NUMERO, claveNumeros } from '../../datos/numeros';
import { claveBailarinas, claveLiga } from '../../datos/liga';
import { preciosDelCatalogo } from '../bailarinas/config';
import { ajustesDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { acotarDuracion, textoLimpio } from '../../utiles/piezas';

export { MAX_INTEGRANTES };
export const ID = 'carrera';
export const MAX_NOMBRE = 24;

export const COLORES = ['#D4AF37', '#4FC3F7', '#F06292', '#81C784', '#B388FF', '#FF8A65'];

// Regalos con los que arranca cada integrante nuevo (se pueden cambiar; los IDs se confirman
// en el Buscador de regalos).
export const REGALOS_INICIALES = [
  { giftId: '5655', regalo: 'Rose', valor: 1 },
  { giftId: '5487', regalo: 'Finger Heart', valor: 5 },
  { giftId: '5827', regalo: 'Ice Cream Cone', valor: 1 },
  { giftId: '5780', regalo: 'Bouquet Flower', valor: 30 },
  { giftId: '5269', regalo: 'TikTok', valor: 1 },
  { giftId: '', regalo: '', valor: 1 },
] as const;

export type IntegranteAjustes = {
  id: string;
  nombre: string;
  color: string;
  giftId: string;
  regalo: string;
  valor: number;
  meta: number;
  /** Bailarina de este integrante (Bailarinas en juego): toma su nombre, color, regalo y foto. */
  bailarina?: string;
};

export type AjustesCarrera = {
  titulo: string;
  /** Segundos de la ronda. */
  duracion: number;
  /** Los regalos solo cuentan con el reloj en marcha. */
  soloConReloj: boolean;
  sonido: boolean;
  reloj: RelojRonda;
  /** Cambia al reiniciar: el widget pone los puntos en 0. */
  ronda: number;
  integrantes: IntegranteAjustes[];
};

export function nuevoIntegrante(i: number, id: string = idAleatorio(6)): IntegranteAjustes {
  const regalo = REGALOS_INICIALES[i % REGALOS_INICIALES.length] ?? REGALOS_INICIALES[0];
  return { id, nombre: `Integrante ${i + 1}`, color: COLORES[i % COLORES.length] ?? '#D4AF37', ...regalo, meta: 1000 };
}

export const POR_DEFECTO: AjustesCarrera = {
  titulo: 'Carrera de regalos',
  duracion: 300,
  soloConReloj: true,
  sonido: true,
  reloj: { e: 'listo', fin: 0, r: 0 },
  ronda: 0,
  integrantes: [0, 1, 2, 3, 4].map((i) => nuevoIntegrante(i, `j${i + 1}`)),
};

/** La duración de la ronda (segundos), acotada. */
export const duracionDe = (a: AjustesCarrera): number => acotarDuracion(a.duracion, POR_DEFECTO.duracion);

/** Las integrantes que juegan: las que son una bailarina activa (hasta MAX_INTEGRANTES), con sus datos. */
export function integrantesEnJuego<T extends { bailarina?: string; nombre: string; giftId: string; regalo: string; valor: number; color: string }>(
  estado: EstadoPanel, lista: readonly T[],
) {
  return lista.map((x) => completarParticipante(estado, x, x.bailarina ? [x.bailarina] : []))
    .filter((j) => j.miembros.length)
    .slice(0, MAX_INTEGRANTES);
}

/** La configuración del widget carrera.html. */
export function configCarrera(estado: EstadoPanel): ConfigCarrera {
  const cfg = ajustesDe(estado, ID, POR_DEFECTO);
  return {
    ti: textoLimpio(cfg.titulo).slice(0, 30),
    // Con números, solo juegan las integrantes que son bailarinas registradas (las demás no tienen número).
    j: integrantesEnJuego(estado, cfg.integrantes).map((j, i) => {
      return {
        i: j.id,
        n: textoLimpio(j.nombre).slice(0, MAX_NOMBRE) || `Integrante ${i + 1}`,
        c: j.color,
        m: Math.max(1, Number(j.meta) || 1),
        ...claveFotos(j.fotos),
        ...claveNumeros(estado, j.miembros.map((b) => b.id)),
        ...claveBailarinas(j.miembros.map((b) => b.id)),
      };
    }),
    ...CLAVE_MODO_NUMERO,
    ...claveLiga(estado), // Liga de la semana (panel/datos/liga.ts)
    pr: preciosDelCatalogo(estado),
    t: { ...cfg.reloj, d: duracionDe(cfg) },
    ro: cfg.ronda,
    sr: cfg.soloConReloj ? 1 : 0,
    s: cfg.sonido ? 1 : 0,
  };
}

/**
 * Solo bloquea lo que rompería el widget: si bloqueara por un regalo a medio escribir, el reloj
 * tampoco llegaría a OBS. Los regalos faltantes o repetidos se avisan en la vista.
 */
export const validarCarrera = (estado: EstadoPanel): string =>
  (ajustesDe(estado, ID, POR_DEFECTO).integrantes.length ? '' : 'La carrera necesita al menos 1 integrante.');

/** Problemas de los regalos asignados (no impiden enviar la configuración). */
export function problemasRegalos(lista: readonly IntegranteAjustes[]): string[] {
  const problemas: string[] = [];
  lista.forEach((j, i) => {
    if (!textoLimpio(j.giftId) && !textoLimpio(j.regalo)) problemas.push(`${textoLimpio(j.nombre) || `El integrante ${i + 1}`} no tiene regalo: no sumará puntos.`);
  });
  const ids = lista.map((j) => textoLimpio(j.giftId));
  const repetidos = new Set(ids.filter((id, i) => id && ids.indexOf(id) !== i));
  repetidos.forEach((id) => problemas.push(`El regalo ${id} está en dos integrantes: solo le suma al primero.`));
  return problemas;
}

registrar(ID, { config: (estado) => ({ ...configCarrera(estado), ...claveHoraFeliz(estado) }) /* + Hora feliz (panel/datos/modulos.ts) */, validar: validarCarrera });
