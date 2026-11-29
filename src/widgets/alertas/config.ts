// =============================================================================
// widgets/alertas/config.ts — Configuración del widget "Alertas de eventos" (alertas.html)
//
// Claves cortas (NO renombrar):
//   ev = eventos activos { regalo, follow, share } · min = monedas mínimas para alertar un regalo
//   d = segundos en pantalla (2 a 15) · s = sonido (1/0)
//   ll = Lluvia de regalos (fase 5; solo si está encendida, ver reglasLluvia.ts) · pr = precios del Buscador
// =============================================================================

import type { ConfigBase } from '../../tipos/widgets';
import type { ConfigLluvia } from './reglasLluvia';

export interface EventosAlerta {
  regalo?: boolean;
  follow?: boolean;
  share?: boolean;
}

export interface ConfigAlertas extends ConfigBase {
  ev?: EventosAlerta;
  min?: number;
  d?: number;
  s?: number;
  ll?: ConfigLluvia;
  pr?: Record<string, number>;
}
