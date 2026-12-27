// =============================================================================
// vistas/activador/config.ts — Ajustes del "Activador" (antes "Marcador") y configuración de su widget
//
// De 1 a 6 integrantes, cada uno con su nombre, color (opcional), regalo y monedas por regalo;
// sin barras ni metas. Cuando llega el regalo de una, queda activa `segundosActiva` segundos y
// luego se apaga, o (modo «monedas», el de siempre desde 2026-11-28) un tiempo que depende de lo que
// vale el regalo: `segundosTiempo` por cada `monedasTiempo` monedas, sumado al que le quedaba.
// Con `cualquierRegalo`, quien activa a una queda con ella y cualquier otro regalo suyo le suma.
// El puntaje se puede ocultar (`mostrarPuntos`). Con `unaALaVez` solo se enciende una: las demás
// esperan turno en fila con su tiempo guardado. `opacidadInactiva` (%) y `inactivasGris` regulan
// cómo se ven las apagadas (2026-11-29). El reloj de la ronda es el
// mismo de la carrera. Se registra en sincronizar AL CARGAR; config() y validar() son PURAS.
// Desde el 2026-12-14 va siempre en MODO NÚMERO (panel/datos/numeros.ts): cada integrante lleva el número
// de su bailarina; quien lo escribe en el chat queda con ella y cualquier regalo suyo la enciende.
// (Port de las secciones 1 y 2 de legado/js/panel/vistas/marcador.js.)
// =============================================================================

import { idAleatorio } from '../../../nucleo/nube';
import type { EstadoPanel } from '../../../tipos/panel';
import type { RelojRonda } from '../../../tipos/reloj';
import {
  MAX_INTEGRANTES, MAX_SEGUNDOS_ACTIVA, MAX_SEGUNDOS_POR_MONEDA, OPACIDAD_INACTIVA, type ConfigActivador,
} from '../../../widgets/activador/config';
import { claveFotos, completarParticipante } from '../../datos/bailarinas';
import { claveHoraFeliz } from '../../datos/modulos';
import { CLAVE_MODO_NUMERO, claveNumeros } from '../../datos/numeros';
import { claveBailarinas, claveLiga } from '../../datos/liga';
import { preciosDelCatalogo } from '../bailarinas/config';
import { ajustesDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { acotarDuracion, textoLimpio } from '../../utiles/piezas';
import { COLORES, REGALOS_INICIALES } from '../carrera/config';

export { MAX_INTEGRANTES, MAX_SEGUNDOS_ACTIVA, REGALOS_INICIALES };
// El id sigue siendo 'marcador' (nombre anterior): es la clave de lo guardado, de Supabase y de la URL. NO cambiar.
export const ID = 'marcador';
export const MAX_NOMBRE = 24;

export type IntegranteActivadorAjustes = {
  id: string;
  nombre: string;
  color: string;
  /** Sin marcar, la tarjeta usa el acento del estilo. */
  usarColor: boolean;
  giftId: string;
  regalo: string;
  valor: number;
  /** Bailarina de este integrante (Bailarinas en juego): toma su nombre, color, regalo y foto. */
  bailarina?: string;
};

export type AjustesActivador = {
  titulo: string;
  duracion: number;
  /** Por defecto los regalos cuentan siempre, hasta reiniciar. */
  soloConReloj: boolean;
  sonido: boolean;
  /** Segundos que queda activa una integrante cuando llega su regalo. */
  segundosActiva: number;
  /** 'monedas' = el tiempo depende de lo que vale el regalo; 'fijo' = siempre `segundosActiva`. */
  modoTiempo: 'monedas' | 'fijo';
  /** Modo monedas: cada `monedasTiempo` monedas la encienden `segundosTiempo` segundos. */
  monedasTiempo: number;
  segundosTiempo: number;
  /** Quien activa a una queda con ella: cualquier otro regalo suyo también le suma tiempo y puntos. */
  cualquierRegalo: boolean;
  /** Mostrar el puntaje en cada tarjeta. */
  mostrarPuntos: boolean;
  /** Solo una encendida: las demás esperan turno (false = todas a la vez, como siempre). */
  unaALaVez: boolean;
  /** Opacidad de las inactivas, en % (10 a 100). */
  opacidadInactiva: number;
  /** Las inactivas en blanco y negro. */
  inactivasGris: boolean;
  reloj: RelojRonda;
  ronda: number;
  integrantes: IntegranteActivadorAjustes[];
};

// Regalos con los que arranca cada integrante nuevo (los mismos de la carrera).
export function nuevoIntegrante(i: number, id: string = idAleatorio(6)): IntegranteActivadorAjustes {
  const regalo = REGALOS_INICIALES[i % REGALOS_INICIALES.length] ?? REGALOS_INICIALES[0];
  return { id, nombre: `Integrante ${i + 1}`, color: COLORES[i % COLORES.length] ?? '#D4AF37', usarColor: true, ...regalo };
}

export const POR_DEFECTO: AjustesActivador = {
  titulo: '',
  duracion: 300,
  soloConReloj: false,
  sonido: true,
  segundosActiva: 30,
  modoTiempo: 'monedas',
  monedasTiempo: 10,
  segundosTiempo: 5,
  cualquierRegalo: true,
  mostrarPuntos: true,
  unaALaVez: false,
  opacidadInactiva: 70, // antes fijo en 45 %: el usuario las veía muy apagadas
  inactivasGris: true,
  reloj: { e: 'listo', fin: 0, r: 0 },
  ronda: 0,
  integrantes: [0, 1, 2, 3].map((i) => nuevoIntegrante(i, `m${i + 1}`)),
};

export const duracionDe = (a: AjustesActivador): number => acotarDuracion(a.duracion, POR_DEFECTO.duracion);

/** Segundos de activación, entre 1 y MAX_SEGUNDOS_ACTIVA (vacío o inválido = el valor por defecto). */
export function segundosActivaDe(a: AjustesActivador): number {
  const n = Math.round(Number(a.segundosActiva));
  return n > 0 ? Math.min(MAX_SEGUNDOS_ACTIVA, n) : POR_DEFECTO.segundosActiva;
}

/** Modo monedas: segundos por cada moneda (0 = tiempo fijo). Vacío o inválido = 10 monedas → 5 s. */
export function segundosPorMonedaDe(a: AjustesActivador): number {
  if (a.modoTiempo === 'fijo') return 0;
  const monedas = Number(a.monedasTiempo) > 0 ? Number(a.monedasTiempo) : POR_DEFECTO.monedasTiempo;
  const segundos = Number(a.segundosTiempo) > 0 ? Number(a.segundosTiempo) : POR_DEFECTO.segundosTiempo;
  return Math.min(MAX_SEGUNDOS_POR_MONEDA, Math.round((segundos / monedas) * 1000) / 1000) || 0.001;
}

/** Opacidad de las inactivas (%) entre 10 y 100 (vacío o inválido = el valor por defecto). */
export function opacidadDe(a: AjustesActivador): number {
  const n = Math.round(Number(a.opacidadInactiva));
  return n > 0 ? Math.min(100, Math.max(10, n)) : POR_DEFECTO.opacidadInactiva;
}

/** Las integrantes que juegan: las que son una bailarina activa (hasta MAX_INTEGRANTES), con sus datos. */
export function integrantesEnJuego<T extends { bailarina?: string; nombre: string; giftId: string; regalo: string; valor: number; color: string }>(
  estado: EstadoPanel, lista: readonly T[],
) {
  return lista.map((x) => completarParticipante(estado, x, x.bailarina ? [x.bailarina] : []))
    .filter((j) => j.miembros.length)
    .slice(0, MAX_INTEGRANTES);
}

export function configActivador(estado: EstadoPanel): ConfigActivador {
  const cfg = ajustesDe(estado, ID, POR_DEFECTO);
  return {
    ti: textoLimpio(cfg.titulo).slice(0, 30),
    // Con números, solo juegan las integrantes que son bailarinas registradas (las demás no tienen número).
    j: integrantesEnJuego(estado, cfg.integrantes).map((j, i) => {
      return {
        i: j.id,
        n: textoLimpio(j.nombre).slice(0, MAX_NOMBRE) || `Integrante ${i + 1}`,
        c: j.usarColor || j.miembros.length ? j.color : '', // una bailarina siempre lleva su color
        ...claveFotos(j.fotos),
        ...claveNumeros(estado, j.miembros.map((b) => b.id)),
        ...claveBailarinas(j.miembros.map((b) => b.id)),
      };
    }),
    t: { ...cfg.reloj, d: duracionDe(cfg) },
    ro: cfg.ronda,
    sr: cfg.soloConReloj ? 1 : 0,
    s: cfg.sonido ? 1 : 0,
    ta: segundosActivaDe(cfg),
    ...(segundosPorMonedaDe(cfg) ? { tm: segundosPorMonedaDe(cfg) } : {}),
    ...CLAVE_MODO_NUMERO,
    ...claveLiga(estado), // Liga de la semana (panel/datos/liga.ts)
    pr: preciosDelCatalogo(estado), // cualquier regalo suma: los que llegan sin precio valen el del Buscador
    ...(cfg.mostrarPuntos ? {} : { ps: 0 }),
    ...(cfg.unaALaVez ? { ut: 1 } : {}),
    ...(opacidadDe(cfg) / 100 !== OPACIDAD_INACTIVA ? { oi: opacidadDe(cfg) / 100 } : {}),
    ...(cfg.inactivasGris ? {} : { gi: 0 }),
  };
}

export const validarActivador = (estado: EstadoPanel): string =>
  (ajustesDe(estado, ID, POR_DEFECTO).integrantes.length ? '' : 'El activador necesita al menos 1 integrante.');

/** Problemas de los regalos asignados (no impiden enviar la configuración). */
export function problemasRegalos(lista: readonly IntegranteActivadorAjustes[]): string[] {
  const problemas: string[] = [];
  lista.forEach((j, i) => {
    if (!textoLimpio(j.giftId) && !textoLimpio(j.regalo)) problemas.push(`${textoLimpio(j.nombre) || `El integrante ${i + 1}`} no tiene regalo: no se activará ni sumará puntos.`);
  });
  const ids = lista.map((j) => textoLimpio(j.giftId));
  new Set(ids.filter((id, i) => id && ids.indexOf(id) !== i))
    .forEach((id) => problemas.push(`El regalo ${id} está en dos integrantes: solo le suma al primero.`));
  return problemas;
}

registrar(ID, { config: (estado) => ({ ...configActivador(estado), ...claveHoraFeliz(estado) }) /* + Hora feliz (panel/datos/modulos.ts) */, validar: validarActivador });
