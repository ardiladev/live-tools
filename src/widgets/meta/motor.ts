// =============================================================================
// widgets/meta/motor.ts — Reglas del widget "Meta" (sin React)
//
// El progreso se guarda en este navegador (live-tools:meta:<w>; sin `w`, …:url-<tipo>) como
// { ro, t, b, o, m, p }: una recarga de OBS sigue donde iba, y vuelve a 0 cuando el panel manda
// una ronda nueva (`ro`, botón «Empezar de cero»). Un cambio en vivo no borra el conteo (salvo que
// cambie el tipo de meta, porque entonces cuenta otra cosa). Si la persona cambia la meta en el
// panel (también con OBS cerrado: `b`), manda la suya; si no, se respeta la que se duplicó en el LIVE.
// Al alcanzarla: brillo + sonido (+ confeti continuo si cf = 1, durante cd s) y, tras 3,5 s con la barra llena, duplicar / volver a 0 / nada.
// (Port de legado/js/widgets/meta.js.)
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { escribirGuardado, leerGuardado } from '../../nucleo/juego';
import { sonar } from '../../nucleo/sonido';
import type { EventoLive } from '../../tipos/eventos';
import type { ConfigMeta, TipoMeta } from './config';

// Qué cuenta cada tipo de meta. Para una meta nueva, se agrega una entrada aquí (y su vista en
// src/panel/vistas/metas).
export const TIPOS_META: Record<TipoMeta, { unidad: string; cuenta: (e: EventoLive) => number }> = {
  likes: { unidad: 'Likes', cuenta: (e) => (e.tipo === 'like' ? e.cantidad : 0) },
  follows: { unidad: 'Seguidores', cuenta: (e) => (e.tipo === 'follow' ? 1 : 0) },
  shares: { unidad: 'Compartidos', cuenta: (e) => (e.tipo === 'share' ? 1 : 0) },
  // Ojo: TikTok no siempre manda el precio del regalo; sin precio, el regalo suma 0.
  monedas: { unidad: 'Monedas', cuenta: (e) => (e.tipo === 'regalo' ? e.diamantes * e.cantidad : 0) },
};

/** Dónde se guarda el progreso, seguido del `w` del widget. NO renombrar: ya está en el navegador de OBS. */
export const CLAVE_GUARDADO = 'live-tools:meta:';

/** Lo guardado: ronda, tipo, meta puesta en el panel, meta vigente, conteo y si falta aplicar la acción de la meta alcanzada. */
interface Guardado {
  ro: number;
  t: string;
  b: number;
  o: number;
  m: number;
  p?: number;
}

export const PAUSA_CELEBRACION_MS = 3500; // tiempo con la barra llena antes de duplicar/reiniciar

export interface EstadoMeta {
  tipo: TipoMeta;
  titulo: string;
  /** El vigente (puede haberse duplicado durante el LIVE). */
  objetivo: number;
  actual: number;
  /** Cuántas veces se alcanzó (reinicia la animación de brillo). */
  celebraciones: number;
  /** Confeti al alcanzarla (clave cf). */
  confeti: boolean;
  /** Cuántos segundos sigue saliendo el confeti (clave cd); 0 = mientras la meta esté llena. */
  segundosConfeti: number;
}

export interface MotorMeta extends Observable<EstadoMeta> {
  aplicarConfig(cfg: ConfigMeta): void;
  alEvento(evento: EventoLive): void;
}

/** Sin la clave cd, el confeti sale durante estos segundos. */
export const SEGUNDOS_CONFETI = 5;
/** cd: segundos (1–300) o 0 = mientras la meta esté llena; cualquier otra cosa, el valor por defecto. */
export function segundosConfeti(cd: unknown): number {
  const n = Number(cd);
  if (cd === undefined || cd === null || cd === '' || !Number.isFinite(n) || n < 0) return SEGUNDOS_CONFETI;
  return n === 0 ? 0 : Math.min(300, Math.max(1, Math.round(n)));
}

const esTipo = (t: unknown): t is TipoMeta => typeof t === 'string' && Object.hasOwn(TIPOS_META, t);

export function crearMotorMeta(): MotorMeta {
  const estado = crearEstadoObservable<EstadoMeta>({ tipo: 'likes', titulo: 'Meta', objetivo: 100, actual: 0, celebraciones: 0, confeti: false, segundosConfeti: SEGUNDOS_CONFETI });
  let alAlcanzar = 'nada';
  let sonido = true;
  let objetivoConfigurado = 100; // el que puso la persona
  let ronda = 0;
  let claveGuardado = ''; // '' = todavía no llegó una configuración completa: no se guarda nada
  let accionPendiente: ReturnType<typeof setTimeout> | undefined; // la pausa con la barra llena

  function guardar(): void {
    if (!claveGuardado) return;
    const e = estado.obtener();
    escribirGuardado(claveGuardado, {
      ro: ronda, t: e.tipo, b: objetivoConfigurado, o: e.objetivo, m: e.actual, ...(accionPendiente ? { p: 1 } : {}),
    } satisfies Guardado);
  }

  function cancelarAccion(): void {
    clearTimeout(accionPendiente);
    accionPendiente = undefined;
  }

  /** Lo que pasa tras dejar ver la barra llena: duplicar, volver a 0 o nada. */
  function programarAccion(): void {
    cancelarAccion();
    accionPendiente = setTimeout(() => {
      accionPendiente = undefined;
      estado.fijar((x) => ({
        ...x,
        objetivo: alAlcanzar === 'duplicar' ? x.objetivo * 2 : x.objetivo,
        actual: alAlcanzar === 'reiniciar' ? 0 : x.actual,
      }));
      guardar();
    }, PAUSA_CELEBRACION_MS);
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,

    /** Aplica una configuración. Puede llegar en cualquier momento (cambios en vivo). */
    aplicarConfig(cfg) {
      const nuevoTipo: TipoMeta = esTipo(cfg.t) ? cfg.t : 'likes';
      alAlcanzar = cfg.al || 'nada';
      sonido = cfg.s !== 0;
      // Color propio de la meta; sin él, la barra usa el acento del estilo (meta.css).
      if (/^#[0-9a-f]{6}$/i.test(String(cfg.col))) document.documentElement.style.setProperty('--color', String(cfg.col));
      else document.documentElement.style.removeProperty('--color');

      // Si la persona cambió la meta, manda la suya; si no, se respeta la que se duplicó en el LIVE.
      const nuevoObjetivo = Math.max(1, Number(cfg.o) || 100);
      const cambioObjetivo = nuevoObjetivo !== objetivoConfigurado;
      objetivoConfigurado = nuevoObjetivo;
      const antes = estado.obtener();
      let actual = nuevoTipo !== antes.tipo ? 0 : antes.actual;
      let objetivo = cambioObjetivo ? nuevoObjetivo : antes.objetivo;

      // Al abrir la fuente (o con otra ronda u otro tipo): se sigue desde lo guardado, o desde 0.
      // Sin `t` es la configuración vacía de una fuente que aún no recibió la suya: no se toca nada.
      const nuevaRonda = Number(cfg.ro) || 0;
      const nuevaClave = esTipo(cfg.t) ? `${CLAVE_GUARDADO}${cfg.w || `url-${nuevoTipo}`}` : '';
      if (nuevaClave && (nuevaClave !== claveGuardado || nuevaRonda !== ronda || nuevoTipo !== antes.tipo)) {
        cancelarAccion();
        const g = leerGuardado<Guardado>(nuevaClave);
        const sirve = g?.ro === nuevaRonda && g.t === nuevoTipo;
        actual = sirve ? Math.max(0, Number(g.m) || 0) : 0;
        objetivo = sirve && g.b === nuevoObjetivo ? Math.max(1, Number(g.o) || nuevoObjetivo) : nuevoObjetivo;
        // Se recargó justo con la barra llena: la acción que faltaba se aplica ahora.
        if (sirve && g.p === 1 && actual >= objetivo) programarAccion();
      }
      claveGuardado = nuevaClave;
      ronda = nuevaRonda;

      estado.fijar((e) => ({
        ...e,
        actual,
        tipo: nuevoTipo,
        titulo: String(cfg.ti || 'Meta'),
        objetivo,
        confeti: Number(cfg.cf) === 1,
        segundosConfeti: segundosConfeti(cfg.cd),
      }));
      guardar();
    },

    alEvento(evento) {
      const e = estado.obtener();
      const suma = TIPOS_META[e.tipo].cuenta(evento);
      if (!suma) return;

      const antes = e.actual;
      const actual = antes + suma;
      const alcanzada = antes < e.objetivo && actual >= e.objetivo;
      estado.fijar({ ...e, actual, celebraciones: alcanzada ? e.celebraciones + 1 : e.celebraciones });

      if (alcanzada) {
        if (sonido) sonar({ frecuencia: 660, duracion: 0.6 });
        programarAccion(); // se deja ver la barra llena un momento antes de aplicarla
      }
      guardar();
    },
  };
}
