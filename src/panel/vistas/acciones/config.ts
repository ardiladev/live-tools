// =============================================================================
// vistas/acciones/config.ts — Ajustes de "Acciones" y configuración de su widget (acciones.html)
//
// Se registra en sincronizar AL CARGAR; config() es PURA. Al widget solo le llegan las reglas
// encendidas y completas (con disparador y al menos una acción); `rc` solo si alguna manda retos.
// Si un regalo cambió de código, el Buscador recuerda los anteriores (`idsAnteriores`): la regla
// sigue sirviendo y al widget le llega el código actual.
// =============================================================================

import { idAleatorio } from '../../../nucleo/nube';
import { urlSegura } from '../../../nucleo/juego';
import type { EventoLive } from '../../../tipos/eventos';
import type { EstadoPanel, Regalo } from '../../../tipos/panel';
import type { ConfigAcciones, ReglaConfig } from '../../../widgets/acciones/config';
import { DESCANSO_MAX_S, DURACION_MAX_S, DURACION_MIN_S, MAX_REGLAS, type Sonido } from '../../../widgets/acciones/reglas';
import { ajustesDe, nombreRegalo } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { textoLimpio } from '../../utiles/piezas';
import { idColaDe } from '../cola/compartido';

export const ID = 'acciones';
export { MAX_REGLAS };

export type ReglaAjustes = {
  id: string;
  activa: boolean;
  tipo: 'regalo' | 'comando';
  giftId: string;
  /** Cantidad mínima en un mismo envío. */
  minimo: number;
  comando: string;
  texto: string;
  imagen: string;
  confeti: boolean;
  sonido: Sonido | '';
  reto: string;
  /** Segundos en pantalla. */
  duracion: number;
  /** Segundos de descanso entre disparos. */
  descanso: number;
};

export type AjustesAcciones = { reglas: ReglaAjustes[] };

export const POR_DEFECTO: AjustesAcciones = { reglas: [] };

/** Una regla recién creada. Los comandos descansan 10 s: en el chat se pueden repetir gratis. */
export const reglaNueva = (tipo: ReglaAjustes['tipo']): ReglaAjustes => ({
  id: idAleatorio(8),
  activa: true,
  tipo,
  giftId: '',
  minimo: 1,
  comando: '',
  texto: tipo === 'regalo' ? '¡Gracias {usuario} por {regalo}!' : '¡{usuario} lo pidió!',
  imagen: '',
  confeti: false,
  sonido: 'campana',
  reto: '',
  duracion: 5,
  descanso: tipo === 'comando' ? 10 : 0,
});

/** El regalo del Buscador con ese código, o el que lo tuvo antes. */
export function regaloDe(catalogo: EstadoPanel['regalos'], giftId: string): Regalo | undefined {
  const id = textoLimpio(giftId);
  if (!id) return undefined;
  return catalogo[id] || Object.values(catalogo).find((r) => r.idsAnteriores?.includes(id));
}

/** Lo que le falta a una regla para funcionar, o ''. */
export function problemaDe(r: ReglaAjustes): string {
  if (r.tipo === 'regalo' && !textoLimpio(r.giftId)) return 'Falta elegir el regalo.';
  if (r.tipo === 'comando' && !textoLimpio(r.comando)) return 'Falta escribir el comando.';
  if (textoLimpio(r.imagen) && !urlSegura(textoLimpio(r.imagen))) return 'La imagen debe ser una dirección que empiece por https://';
  if (!textoLimpio(r.texto) && !textoLimpio(r.imagen) && !r.confeti && !r.sonido && !textoLimpio(r.reto)) return 'Falta elegir al menos una acción.';
  return '';
}

/** Las reglas que de verdad se disparan. */
export const reglasListas = (a: AjustesAcciones): ReglaAjustes[] =>
  a.reglas.slice(0, MAX_REGLAS).filter((r) => r.activa && !problemaDe(r));

function reglaParaWidget(r: ReglaAjustes, catalogo: EstadoPanel['regalos']): ReglaConfig {
  const regalo = r.tipo === 'regalo' ? regaloDe(catalogo, r.giftId) : undefined;
  return {
    i: r.id,
    ...(r.tipo === 'regalo'
      ? {
        t: 'r' as const,
        g: regalo?.giftId || textoLimpio(r.giftId),
        gn: textoLimpio(regalo?.nombre).slice(0, 40),
        // La imagen del regalo solo acompaña al reto (son URLs largas y la configuración tiene tope).
        ...(textoLimpio(r.reto) && regalo?.imagen ? { gi: urlSegura(regalo.imagen) } : {}),
        n: Math.max(1, Math.round(Number(r.minimo) || 1)),
      }
      : { t: 'c' as const, c: textoLimpio(r.comando) }),
    x: textoLimpio(r.texto),
    im: textoLimpio(r.imagen),
    cf: r.confeti ? 1 : 0,
    s: r.sonido,
    rt: textoLimpio(r.reto),
    d: Math.min(DURACION_MAX_S, Math.max(DURACION_MIN_S, Number(r.duracion) || 5)),
    e: Math.min(DESCANSO_MAX_S, Math.max(0, Number(r.descanso) || 0)),
  };
}

export function configAcciones(estado: EstadoPanel): ConfigAcciones {
  const listas = reglasListas(ajustesDe(estado, ID, POR_DEFECTO));
  return {
    rg: listas.map((r) => reglaParaWidget(r, estado.regalos)),
    ...(listas.some((r) => textoLimpio(r.reto)) ? { rc: idColaDe(estado) } : {}),
  };
}

/** El evento simulado que dispara la regla (botones de prueba de la vista previa). */
export function eventoDePrueba(r: ReglaAjustes, catalogo: EstadoPanel['regalos'], usuario: string): EventoLive {
  if (r.tipo === 'comando') return { tipo: 'chat', usuario, texto: textoLimpio(r.comando) };
  const regalo = regaloDe(catalogo, r.giftId);
  return {
    tipo: 'regalo',
    usuario,
    giftId: regalo?.giftId || textoLimpio(r.giftId),
    nombre: nombreRegalo(regalo),
    cantidad: Math.max(1, Math.round(Number(r.minimo) || 1)),
    diamantes: regalo?.diamantes || 0,
    imagen: regalo?.imagen || '',
  };
}

/** Supabase no guarda configuraciones de más de 20 000 bytes (supabase/esquema.sql); el resto es para el estilo. */
export const MAX_BYTES = 17000;

export const validarAcciones = (estado: EstadoPanel): string =>
  (new TextEncoder().encode(JSON.stringify(configAcciones(estado))).length > MAX_BYTES
    ? 'Las reglas ocupan demasiado. Acorta las direcciones de las imágenes o apaga alguna regla.' : '');

registrar(ID, { config: configAcciones, validar: validarAcciones });
