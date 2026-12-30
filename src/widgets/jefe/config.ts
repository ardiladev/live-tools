// =============================================================================
// widgets/jefe/config.ts — Configuración del widget "Jefe del LIVE" (jefe.html)
//
// Claves cortas (NO renombrar):
//   ti = nombre del jefe · hp = vida total · t = reloj { e, d, fin, r } · ro = ronda (al cambiar,
//   vida llena) · dl = vida por like · dr = vida por moneda de regalo · v = monedas de un regalo
//   sin precio · tv = texto de victoria · sr = solo con el reloj en marcha (1/0) · s = sonido (1/0)
//   mo = monstruo: gelaton | golem | dragon | rey (sin `mo` = bestia, el de siempre; ver
//        monstruos/catalogo.ts)
//   md = 'mascota': MASCOTA DEL LIVE (2026-11-24, fase 4; reglas en motorMascota.ts): en vez de quitar
//        vida, el público la hace crecer. Con ella, hp = puntos por nivel, dl = puntos por like,
//        dr = puntos por moneda, mc = color de la mascota y zz = segundos sin chat para dormirse
//        (0 = nunca) y as = su aspecto (componentes/criatura/especies.ts; sin `as`, un dragón del
//        color `mc`). No usa reloj.
// =============================================================================

import type { Aspecto } from '../../componentes/criatura/especies';
import type { RelojRonda } from '../../tipos/reloj';
import type { ConfigBase } from '../../tipos/widgets';

export interface ConfigJefe extends ConfigBase {
  ti?: string;
  hp?: number;
  t?: RelojRonda;
  ro?: number;
  dl?: number;
  dr?: number;
  v?: number;
  tv?: string;
  sr?: number;
  s?: number;
  mo?: string;
  md?: 'mascota';
  mc?: string;
  as?: Partial<Aspecto>;
  zz?: number;
}

/** Fase del jefe: la del reloj, salvo 'escapo' (se acabó el tiempo) y 'vencido'. */
export type FaseJefe = 'listo' | 'corre' | 'pausa' | 'escapo' | 'vencido';
