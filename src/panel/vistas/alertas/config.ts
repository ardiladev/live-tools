// =============================================================================
// vistas/alertas/config.ts — Ajustes de "Alertas de eventos" y configuración de su widget
//
// Se registra en sincronizar AL CARGAR; config() y validar() son PURAS. Para alertar un evento
// nuevo: su plantilla en src/widgets/alertas/motor.ts y su casilla en la vista.
// (Port de legado/js/panel/vistas/alertas.js.)
// Lluvia de regalos (fase 5): `lluvia` es OPCIONAL; solo encendida agrega `ll` (con las bailarinas
// activas, para el color) y `pr` (precios del Buscador). Apagada, la configuración es la de siempre.
// Igual con los sonidos propios (`sonidos` → `sp` y `sv`; ver subirSonidos.ts) y la voz del chat (`voz` → `vz`).
// =============================================================================

import type { EstadoPanel } from '../../../tipos/panel';
import type { ConfigAlertas } from '../../../widgets/alertas/config';
import { bailarinasActivas } from '../../datos/bailarinas';
import { ajustesDe } from '../../estado/almacen';
import { numerosVigentes } from '../../datos/numeros';
import { textoLimpio } from '../../utiles/piezas';
import { preciosDelCatalogo } from '../bailarinas/config';
import { registrar } from '../../estado/sincronizar';

export const ID = 'alertas';

export type AjustesAlertas = {
  eventos: { regalo: boolean; follow: boolean; share: boolean };
  /** Monedas mínimas para alertar un regalo (los regalos sin precio se alertan siempre). */
  minimo: number;
  /** Segundos en pantalla. */
  duracion: number;
  sonido: boolean;
  /** Lluvia de regalos (sin el campo, apagada). */
  lluvia?: Partial<AjustesLluvia>;
  /** Sonidos propios por tipo de alerta (sin el campo, el de siempre). */
  sonidos?: Partial<Record<TipoAlerta, SonidoPropio>>;
  /** Volumen de los sonidos propios (0 a 1; sin el campo, 1). */
  volumenSonidos?: number;
  /** Leer el chat en voz alta (sin el campo, apagado). */
  voz?: Partial<AjustesVozPanel>;
};

export type AjustesLluvia = {
  activa: boolean;
  /** Monedas desde las que un regalo trae lluvia. */
  minimo: number;
  /** Segundos que dura. */
  segundos: number;
};

export type TipoAlerta = 'regalo' | 'follow' | 'share';

export type SonidoPropio = {
  id: string;
  /** Nombre del archivo, para mostrarlo. */
  nombre: string;
  /** ¿Ya está en Supabase? */
  subido: boolean;
};

export type AjustesVozPanel = {
  activa: boolean;
  /** '' = automática. */
  nombreVoz: string;
  velocidad: number;
  volumen: number;
  conNombre: boolean;
  prefijo: string;
  maximo: number;
  /** Separadas por comas. */
  bloqueadas: string;
};

export const POR_DEFECTO_VOZ: AjustesVozPanel = {
  activa: false, nombreVoz: '', velocidad: 1, volumen: 1, conNombre: true, prefijo: '', maximo: 120, bloqueadas: '',
};

export const vozDe = (a: AjustesAlertas): AjustesVozPanel => ({ ...POR_DEFECTO_VOZ, ...(a.voz || {}) });

export const POR_DEFECTO_LLUVIA: AjustesLluvia = { activa: false, minimo: 500, segundos: 6 };

export const lluviaDe = (a: AjustesAlertas): AjustesLluvia => {
  const l = { ...POR_DEFECTO_LLUVIA, ...(a.lluvia || {}) };
  return {
    activa: Boolean(l.activa),
    minimo: Math.max(1, Math.round(Number(l.minimo) || POR_DEFECTO_LLUVIA.minimo)),
    segundos: Math.min(15, Math.max(3, Number(l.segundos) || POR_DEFECTO_LLUVIA.segundos)),
  };
};

export const POR_DEFECTO: AjustesAlertas = {
  eventos: { regalo: true, follow: true, share: false },
  minimo: 0,
  duracion: 5,
  sonido: true,
};

export function configAlertas(estado: EstadoPanel): ConfigAlertas {
  const cfg = ajustesDe(estado, ID, POR_DEFECTO);
  return {
    ev: cfg.eventos,
    min: Math.max(0, Number(cfg.minimo) || 0),
    d: Math.min(15, Math.max(2, Number(cfg.duracion) || 5)),
    s: cfg.sonido ? 1 : 0,
    ...claveLluvia(estado, cfg),
    ...clavesSonidos(cfg),
    ...claveVoz(cfg),
  };
}

/** `sp` y `sv` solo si hay algún sonido propio. */
function clavesSonidos(cfg: AjustesAlertas): Pick<ConfigAlertas, 'sp' | 'sv'> {
  const propios = Object.entries(cfg.sonidos || {}).filter(([, s]) => s?.id);
  if (!propios.length) return {};
  return { sp: Object.fromEntries(propios.map(([tipo, s]) => [tipo, s.id])), sv: cfg.volumenSonidos ?? 1 };
}

/** `vz` solo con la voz encendida. */
function claveVoz(cfg: AjustesAlertas): Pick<ConfigAlertas, 'vz'> {
  const v = vozDe(cfg);
  if (!v.activa) return {};
  const bloqueadas = v.bloqueadas.split(',').map(textoLimpio).filter(Boolean);
  return {
    vz: {
      ...(v.nombreVoz ? { v: v.nombreVoz } : {}),
      r: v.velocidad,
      vo: v.volumen,
      n: v.conNombre ? 1 : 0,
      ...(textoLimpio(v.prefijo) ? { p: textoLimpio(v.prefijo) } : {}),
      mx: v.maximo,
      ...(bloqueadas.length ? { bl: bloqueadas } : {}),
    },
  };
}

/** `ll` y `pr` solo con la lluvia encendida. */
function claveLluvia(estado: EstadoPanel, cfg: AjustesAlertas): Pick<ConfigAlertas, 'll' | 'pr'> {
  const l = lluviaDe(cfg);
  if (!l.activa) return {};
  const numeros = numerosVigentes(estado);
  return {
    ll: {
      m: l.minimo,
      d: l.segundos,
      // El número de cada una (el de la semana, como en las competencias): quien lo escribe queda con ella.
      b: bailarinasActivas(estado).map((b) => ({ ...(numeros[b.id] ? { nu: numeros[b.id] } : {}), c: b.color, n: textoLimpio(b.nombre).slice(0, 24) })),
    },
    pr: preciosDelCatalogo(estado),
  };
}

export function validarAlertas(estado: EstadoPanel): string {
  const cfg = ajustesDe(estado, ID, POR_DEFECTO);
  return Object.values(cfg.eventos).some(Boolean) || vozDe(cfg).activa ? '' : 'Activa al menos un tipo de evento.';
}

registrar(ID, { config: configAlertas, validar: validarAlertas });
