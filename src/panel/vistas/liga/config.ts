// =============================================================================
// vistas/liga/config.ts — Configuración del widget "Liga de la semana" (liga.html)
//
// Se registra en sincronizar AL CARGAR; config() es PURA. Los ajustes (la semana, su número, la
// campeona y el historial) están en src/panel/datos/liga.ts; las claves, en src/widgets/liga/config.ts.
// Las victorias no van aquí: el widget las lee de Supabase (leer_tabla_liga).
// =============================================================================

import type { EstadoPanel } from '../../../tipos/panel';
import type { ConfigWidgetLiga } from '../../../widgets/liga/config';
import { bailarinasActivas, fotosDe, ID_REGISTRO, POR_DEFECTO_REGISTRO } from '../../datos/bailarinas';
import { ajustesDe, idNubeDe, tieneIdNube } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { ID_LIGA, POR_DEFECTO_LIGA } from '../../datos/liga';
import { textoLimpio } from '../../utiles/piezas';

export const ID = ID_LIGA;
export const POR_DEFECTO = POR_DEFECTO_LIGA;

export function configLiga(estado: EstadoPanel): ConfigWidgetLiga {
  const cfg = ajustesDe(estado, ID, POR_DEFECTO);
  const todas = ajustesDe(estado, ID_REGISTRO, POR_DEFECTO_REGISTRO).bailarinas;
  const c = cfg.campeona;
  const deCampeona = c ? todas.find((b) => b.id === c.id) : undefined;
  return {
    ti: textoLimpio(cfg.titulo).slice(0, 40),
    sn: cfg.numero,
    ...(cfg.semana > 0 && tieneIdNube(estado, ID) ? { lg: idNubeDe(estado, ID), sm: cfg.semana } : {}),
    bl: bailarinasActivas(estado).map((b) => ({ i: b.id, n: textoLimpio(b.nombre).slice(0, 24), c: b.color, f: fotosDe([b]) })),
    mx: cfg.maximo,
    mo: cfg.monedas ? 1 : 0,
    ...(c ? {
      ca: {
        n: textoLimpio(deCampeona?.nombre || c.nombre).slice(0, 24),
        c: deCampeona?.color || '#D4AF37',
        f: deCampeona ? fotosDe([deCampeona]) : [],
        v: c.victorias,
        m: c.monedas,
        s: c.semana,
      },
      ch: cfg.cartelHasta,
    } : {}),
  };
}

registrar(ID, { config: configLiga });
