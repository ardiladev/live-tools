// =============================================================================
// widgets/marcador/motor.ts — Reglas del "Activador" (antes "Marcador"; sin React)
//
// Una versión sencilla de la carrera de regalos: cada integrante tiene asignado un regalo de
// TikTok y, cuando alguien lo envía, su puntaje sube (precio × cantidad). Sin barras ni metas:
// el puntaje solo crece hasta que se reinicia la ronda. Arriba, el reloj de la ronda.
//   - El regalo se asigna por ID; si ninguno coincide, por el nombre que manda TikTok.
//   - Con el tiempo terminado no suma nada (solo los combos que cierran en los 3 s de gracia del
//     final), ni siquiera en la vista previa. Antes de empezar o en pausa los regalos suman, salvo
//     con `sr` = 1 (solo con el reloj en marcha); en la vista previa cuentan aunque haya `sr`.
//   - Puntos guardados en live-tools:marcador:<w> como { ro, p }; vuelven a 0 al cambiar `ro`.
//   - Al terminar el tiempo: clase `final` en <body> (quien va primero queda destacado) y campana.
//   - Activador (`ta` en la config): el regalo de una integrante, además de sumar, la deja ACTIVA
//     `ta` segundos; otro regalo suyo mientras sigue activa vuelve a empezar la cuenta. Luego se
//     apaga sola. Las horas de término se guardan con los puntos ({ ro, p, a }), así que si OBS
//     recarga la fuente siguen activas las que lo estaban. `ps` = 0 oculta los puntajes.
//   - Tiempo según las monedas (`tm` = segundos por moneda): cada regalo la enciende monedas × `tm`
//     segundos (precio × cantidad, así un combo de 20 rosas vale 20 monedas) y ese tiempo se SUMA
//     al que le quedaba (los combos que llegan en partes también suman). Tope: 1 hora encendida.
// (Port de legado/js/widgets/marcador.js.)
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { multiplicador, type HoraFeliz } from '../../nucleo/conteo';
import { buscarPorRegalo, enGracia, escribirGuardado, leerGuardado, prueba, relojCuenta } from '../../nucleo/juego';
import { leerReloj } from '../../nucleo/reloj';
import { sonar } from '../../nucleo/sonido';
import type { EventoLive, EventoRegalo } from '../../tipos/eventos';
import type { LecturaReloj, RelojRonda } from '../../tipos/reloj';
import { MAX_INTEGRANTES, MAX_SEGUNDOS_ACTIVA, normalizarIntegrante, segundosActiva, segundosPorMoneda, type ConfigMarcador, type IntegranteMarcador } from './config';

export const CLAVE_PUNTOS = 'live-tools:marcador:';

export interface EstadoMarcador {
  titulo: string;
  integrantes: IntegranteMarcador[];
  reloj: RelojRonda;
  soloConReloj: boolean;
  sonido: boolean;
  /** Segundos que queda activa una integrante con su regalo (0 = sin activación). */
  segundosActiva: number;
  /** Segundos activa por moneda del regalo (0 = siempre `segundosActiva`). */
  segundosPorMoneda: number;
  mostrarPuntos: boolean;
  ronda: number | null;
  puntos: Record<string, number>;
  /** id → hora (ms) en que se apaga. Las vencidas pueden seguir aquí: se comparan con la hora. */
  activas: Record<string, number>;
  /** id → cuánto duraba (ms) la activación cuando se encendió o sumó por última vez (para la barra). */
  largos: Record<string, number>;
  imagenesAprendidas: Record<string, string>;
  /** false = el último cambio de puntos vino de la configuración (los números saltan). */
  animarPuntos: boolean;
  /** Sube con cada repintado de todas las tarjetas (configuración, imagen aprendida): corta las
   *  cuentas que siguieran a medias, como en el original. */
  pintadas: number;
  /** id → cuántas veces sumó (reinicia la animación "golpe"). */
  golpes: Record<string, number>;
}

export interface MotorMarcador extends Observable<EstadoMarcador> {
  aplicarConfig(cfg: ConfigMarcador): void;
  alEvento(evento: EventoLive): void;
  alPintarReloj(lectura: LecturaReloj): void;
}

export function crearMotorMarcador(): MotorMarcador {
  const estado = crearEstadoObservable<EstadoMarcador>({
    titulo: '', integrantes: [], reloj: { e: 'listo', d: 300 }, soloConReloj: false, sonido: true,
    segundosActiva: 0, segundosPorMoneda: 0, mostrarPuntos: true, ronda: null, puntos: {}, activas: {}, largos: {}, imagenesAprendidas: {}, animarPuntos: false, pintadas: 0, golpes: {},
  });
  let claveGuardado = '';
  let estadoAnterior: LecturaReloj['estado'] | null = null;

  function restaurar(ronda: number): Pick<EstadoMarcador, 'puntos' | 'activas' | 'largos'> {
    const guardado = leerGuardado<{ ro: number; p: Record<string, unknown>; a?: Record<string, unknown> }>(claveGuardado);
    if (guardado?.ro !== ronda) return { puntos: {}, activas: {}, largos: {} };
    const puntos: Record<string, number> = {};
    for (const [id, valor] of Object.entries(guardado.p || {})) puntos[id] = Math.max(0, Number(valor) || 0);
    const activas: Record<string, number> = {};
    const ahora = Date.now();
    const largos: Record<string, number> = {};
    for (const [id, fin] of Object.entries(guardado.a || {})) {
      if (Number(fin) > ahora) { activas[id] = Number(fin); largos[id] = Number(fin) - ahora; }
    }
    return { puntos, activas, largos };
  }

  /** Guarda puntos y activaciones (estas solo en el modo activador y solo las que siguen vigentes). */
  function guardar(e: Pick<EstadoMarcador, 'ronda' | 'puntos' | 'activas' | 'segundosActiva' | 'segundosPorMoneda'>): void {
    if (!e.segundosActiva && !e.segundosPorMoneda) { escribirGuardado(claveGuardado, { ro: e.ronda, p: e.puntos }); return; }
    const ahora = Date.now();
    const a = Object.fromEntries(Object.entries(e.activas).filter(([, fin]) => fin > ahora));
    escribirGuardado(claveGuardado, { ro: e.ronda, p: e.puntos, a });
  }

  let horaFeliz: HoraFeliz | undefined; // la Hora feliz que manda el panel (cfg.hf)

  function aplicarConfig(cfg: ConfigMarcador): void {
    horaFeliz = cfg.hf;
    claveGuardado = `${CLAVE_PUNTOS}${cfg.w || 'url'}`;
    estado.fijar((e) => {
      const nuevaRonda = Number(cfg.ro) || 0;
      const rondaNueva = nuevaRonda !== e.ronda;
      return {
        ...e,
        integrantes: (Array.isArray(cfg.j) ? cfg.j : []).slice(0, MAX_INTEGRANTES).map(normalizarIntegrante),
        reloj: cfg.t && typeof cfg.t === 'object' ? cfg.t : { e: 'listo', d: 300 },
        soloConReloj: cfg.sr === 1,
        sonido: cfg.s !== 0,
        segundosActiva: segundosActiva(cfg),
        segundosPorMoneda: segundosPorMoneda(cfg),
        mostrarPuntos: cfg.ps !== 0,
        titulo: String(cfg.ti || ''),
        ronda: rondaNueva ? nuevaRonda : e.ronda,
        ...(rondaNueva ? restaurar(nuevaRonda) : { puntos: e.puntos, activas: e.activas, largos: e.largos }),
        animarPuntos: false,
        pintadas: e.pintadas + 1,
      };
    });
  }

  /** ¿Cuenta un regalo que llega ahora? Nunca con el tiempo terminado (pasada la gracia). Si no,
   *  siempre; con `sr`, solo con el reloj en marcha (la vista previa no exige `sr`). */
  function cuentaAhora(e: EstadoMarcador, ahora: number = Date.now()): boolean {
    if (leerReloj(e.reloj, ahora).estado === 'fin' && !enGracia(e.reloj, ahora)) return false;
    return prueba || !e.soloConReloj || relojCuenta(e.reloj, ahora);
  }

  /** Hora (ms) en que se apaga tras un regalo de `monedas` (0 = sin activación). Por monedas, el
   *  tiempo se suma al que le quedaba; fijo, vuelve a empezar desde ahora. */
  function finActivacion(e: EstadoMarcador, id: string, monedas: number): number {
    const ahora = Date.now();
    if (e.segundosPorMoneda) {
      const desde = Math.max(ahora, e.activas[id] || 0);
      return Math.min(ahora + MAX_SEGUNDOS_ACTIVA * 1000, Math.round(desde + monedas * e.segundosPorMoneda * 1000));
    }
    return e.segundosActiva ? ahora + e.segundosActiva * 1000 : 0;
  }

  function alRegalo(evento: EventoRegalo): void {
    const e = estado.obtener();
    const j = buscarPorRegalo(e.integrantes, evento);
    if (!j || !cuentaAhora(e)) return;

    const imagenesAprendidas = evento.imagen && !j.imagen && !e.imagenesAprendidas[j.id]
      ? { ...e.imagenesAprendidas, [j.id]: evento.imagen }
      : e.imagenesAprendidas;

    // TikTok no siempre manda el precio: entonces vale lo configurado en el panel.
    const monedas = (Number(evento.diamantes) || j.valor || 1) * Math.max(1, Number(evento.cantidad) || 1);
    const suma = monedas * multiplicador(horaFeliz); // Hora feliz: x veces
    const puntos = { ...e.puntos, [j.id]: (e.puntos[j.id] || 0) + suma };
    const fin = finActivacion(e, j.id, monedas);
    const activas = fin ? { ...e.activas, [j.id]: fin } : e.activas;
    const largos = fin ? { ...e.largos, [j.id]: fin - Date.now() } : e.largos;
    guardar({ ...e, puntos, activas });
    estado.fijar({
      ...e, puntos, activas, largos, imagenesAprendidas, animarPuntos: true,
      // Con una imagen nueva, el original repinta todas las tarjetas.
      pintadas: imagenesAprendidas !== e.imagenesAprendidas ? e.pintadas + 1 : e.pintadas,
      golpes: { ...e.golpes, [j.id]: (e.golpes[j.id] || 0) + 1 },
    });
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig,
    alEvento(evento) {
      if (evento.tipo === 'regalo') alRegalo(evento);
    },
    alPintarReloj({ estado: estadoReloj }) {
      document.body.classList.toggle('final', estadoReloj === 'fin');
      if (estado.obtener().sonido && estadoReloj === 'fin' && estadoAnterior === 'corre') sonar({ frecuencia: 523, duracion: 0.9, subida: 2 });
      estadoAnterior = estadoReloj;
    },
  };
}
