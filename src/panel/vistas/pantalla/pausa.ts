// =============================================================================
// vistas/pantalla/pausa.ts — Ajustes de la "Pantalla de pausa" y configuración de su widget
//
// Usa el mismo widget pantalla.html en el modo `pa` (fase 5): «Volvemos en…» con cuenta
// regresiva, la próxima dinámica, los mejores apoyos del LIVE (del Registro de bailarinas, si
// está puesto) y un mensaje. La pausa se guarda como la HORA en que termina (`hasta`), igual que
// los relojes de los juegos: si OBS recarga, sigue marcando lo mismo. Se registra AL CARGAR.
// =============================================================================

import type { EstadoPanel } from '../../../tipos/panel';
import { MAX_FANS, type ConfigPantalla } from '../../../widgets/pantalla/config';
import { ID_REGISTRO, POR_DEFECTO_REGISTRO } from '../../datos/bailarinas';
import { ajustesDe, idNubeDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { textoLimpio } from '../../utiles/piezas';

export const ID_PAUSA = 'pausa';

export type AjustesPausa = {
  minutos: number;
  /** Hora en que termina (ms; 0 = sin empezar) y en que empezó. */
  hasta: number;
  inicio: number;
  titulo: string;
  proxima: string;
  mensaje: string;
  /** Cuántos mejores apoyos (0 a 5) y con sus monedas. */
  apoyos: number;
  monedas: boolean;
};

export const POR_DEFECTO_PAUSA: AjustesPausa = {
  minutos: 5,
  hasta: 0,
  inicio: 0,
  titulo: 'Volvemos en',
  proxima: '',
  mensaje: '¡No te vayas! Comparte el LIVE mientras volvemos',
  apoyos: 3,
  monedas: false,
};

export const minutosPausa = (a: AjustesPausa): number => Math.min(240, Math.max(1, Number(a.minutos) || POR_DEFECTO_PAUSA.minutos));

export function configPausa(estado: EstadoPanel): ConfigPantalla {
  const cfg = ajustesDe(estado, ID_PAUSA, POR_DEFECTO_PAUSA);
  const registro = ajustesDe(estado, ID_REGISTRO, POR_DEFECTO_REGISTRO);
  return {
    mo: 'pa',
    rg: idNubeDe(estado, ID_REGISTRO),
    ...(Number(registro.rondaHora) > 0 ? { dsd: Number(registro.rondaHora) } : {}),
    hp: Math.max(0, Number(cfg.hasta) || 0),
    pi: Math.max(0, Number(cfg.inicio) || 0),
    tx: textoLimpio(cfg.titulo).slice(0, 40),
    pd: textoLimpio(cfg.proxima).slice(0, 80),
    mx: textoLimpio(cfg.mensaje).slice(0, 120),
    tf: Math.min(MAX_FANS, Math.max(0, Math.round(Number(cfg.apoyos) || 0))),
    mf: cfg.monedas ? 1 : 0,
  };
}

registrar(ID_PAUSA, { config: configPausa });
