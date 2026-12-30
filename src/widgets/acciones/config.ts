// =============================================================================
// widgets/acciones/config.ts — Configuración del widget "Acciones" (acciones.html)
//
// Claves cortas (NO renombrar):
//   rg = reglas (ver ReglaConfig) · rc = Cola de retos a la que van los retos (su `w`)
// =============================================================================

import type { ConfigBase } from '../../tipos/widgets';

export interface ReglaConfig {
  /** Id de la regla (fijo: con él se recuerda su descanso). */
  i?: string;
  /** Qué la dispara: 'r' regalo · 'c' comando del chat. */
  t?: 'r' | 'c';
  /** Regalo: id, nombre de TikTok (por si cambia el id), imagen y cantidad mínima del envío. */
  g?: string;
  gn?: string;
  gi?: string;
  n?: number;
  /** Comando, tal como se escribe ('!baile'). */
  c?: string;
  /** Mensaje en pantalla, con {usuario}, {regalo} y {cantidad}. */
  x?: string;
  /** Imagen o GIF (URL http/https). */
  im?: string;
  /** 1 = confeti. */
  cf?: number;
  /** Sonido (ver SONIDOS en reglas.ts). */
  s?: string;
  /** Reto que se manda a la Cola de retos. */
  rt?: string;
  /** Segundos en pantalla (2 a 20). */
  d?: number;
  /** Segundos de descanso antes de volver a dispararse (0 = sin descanso). */
  e?: number;
}

export interface ConfigAcciones extends ConfigBase {
  rg?: ReglaConfig[];
  rc?: string;
}
