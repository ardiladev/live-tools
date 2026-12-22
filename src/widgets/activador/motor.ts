// =============================================================================
// widgets/activador/motor.ts — Reglas del "Activador" (antes "Marcador"; sin React)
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
//   - Cualquier regalo (`cq` = 1, solo con activación): quien envía el regalo de una integrante
//     queda con ella (por su cuenta de TikTok); desde ahí CUALQUIER regalo suyo le suma a ella
//     puntos y tiempo, hasta que envíe el regalo de otra. Se guardan con la ronda ({ …, s }).
//   - Una a la vez (`ut` = 1, 2026-11-29): solo una encendida. El regalo de otra mientras tanto
//     suma sus puntos al instante, pero su tiempo queda EN ESPERA (guardado y sumándose con más
//     regalos) y ella entra a la fila en el orden en que le llegó el primero. La encendida puede
//     seguir sumando tiempo; cuando se apaga, sale la primera de la fila con todo su tiempo (sin
//     huecos: empieza donde terminó la anterior). Fila y tiempos se guardan ({ …, c, e }).
//   - Modo número (`nm`, 2026-12-14, src/nucleo/numeros.ts): el regalo de una integrante ya no une
//     a nadie. Quien escribe en el chat el número de su bailarina (`nu`), con la ronda en curso,
//     queda con ella (en `seguidores`) y desde ahí CUALQUIER regalo suyo le suma puntos y tiempo,
//     solo con la ronda en curso (con el tiempo terminado, nadie sigue con nadie).
//   - Donantes (2026-12-22, donantes.ts): quien dona se ve debajo de su bailarina el mismo tiempo que
//     aportó. Se guardan con la ronda ({ …, d }).
// (Port de legado/js/widgets/marcador.js.)
// =============================================================================

import { normalizarLiga, SIN_LIGA, type Liga } from '../../nucleo/liga';
import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { multiplicador, type HoraFeliz } from '../../nucleo/conteo';
import { equipoPorNumero, modoNumero, rondaEnCurso } from '../../nucleo/numeros';
import { buscarPorRegalo, enGracia, escribirGuardado, leerGuardado, prueba, relojCuenta } from '../../nucleo/juego';
import { leerReloj } from '../../nucleo/reloj';
import { sonar } from '../../nucleo/sonido';
import type { EventoChat, EventoLive, EventoRegalo } from '../../tipos/eventos';
import type { LecturaReloj, RelojRonda } from '../../tipos/reloj';
import { aportar, desempacarDonantes, empacarDonantes, encenderDonantes, sinEspera, type Donante } from './donantes';
import {
  MAX_INTEGRANTES, MAX_SEGUNDOS_ACTIVA, normalizarIntegrante, opacidadInactiva, segundosActiva, segundosPorMoneda, type ConfigActivador,
  type IntegranteActivador,
} from './config';

/** Conserva el nombre anterior («marcador»): con otra clave se perderían los puntos guardados en OBS. */
export const CLAVE_PUNTOS = 'live-tools:marcador:';
/** Personas recordadas por ronda (con `cq`); pasado el tope se olvidan las más antiguas. */
export const MAX_SEGUIDORES = 3000;
/** Una a la vez: la siguiente empieza donde terminó la anterior si no pasó más que esto. */
const HUECO_MAXIMO_MS = 5000;

export interface EstadoActivador {
  titulo: string;
  integrantes: IntegranteActivador[];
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
  /** Persona (uid o nombre) → id de la integrante que activó por última vez (con `cq`). */
  seguidores: Record<string, string>;
  /** Con `cq`: cualquier regalo de quien ya activó a una integrante le suma a ella. */
  cualquierRegalo: boolean;
  /** Una a la vez (`ut`): solo una encendida; las demás esperan en fila. */
  unaALaVez: boolean;
  /** Ids en espera, en orden (con `ut`). */
  fila: string[];
  /** id → tiempo (ms) que tendrá encendida cuando le toque (con `ut`). */
  espera: Record<string, number>;
  /** id → quienes la encendieron, cada uno con el tiempo que aportó. */
  donantes: Record<string, Donante[]>;
  /** Opacidad de las inactivas (`oi`) y si van en gris (`gi`). */
  opacidadInactiva: number;
  inactivasGris: boolean;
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
  /** Modo número: se unen escribiendo el número de una bailarina (se ve sobre su foto). */
  modoNumero: boolean;
  /** Liga de la semana (lg, sm) y el `w` del widget (para anotar cada ronda). */
  liga: Liga;
  widget: string;
}

export interface MotorActivador extends Observable<EstadoActivador> {
  aplicarConfig(cfg: ConfigActivador): void;
  alEvento(evento: EventoLive): void;
  alPintarReloj(lectura: LecturaReloj): void;
  /** Con `ut`: revisa si ya le toca a la siguiente de la fila (lo llama el componente). */
  alTic(): void;
}

export function crearMotorActivador(): MotorActivador {
  const estado = crearEstadoObservable<EstadoActivador>({
    titulo: '', integrantes: [], reloj: { e: 'listo', d: 300 }, soloConReloj: false, sonido: true,
    segundosActiva: 0, segundosPorMoneda: 0, mostrarPuntos: true, ronda: null, puntos: {}, activas: {}, largos: {}, seguidores: {}, cualquierRegalo: false, imagenesAprendidas: {}, animarPuntos: false, pintadas: 0, golpes: {},
    unaALaVez: false, fila: [], espera: {}, donantes: {}, opacidadInactiva: 0.45, inactivasGris: true, modoNumero: false, liga: SIN_LIGA, widget: '',
  });
  let claveGuardado = '';
  let estadoAnterior: LecturaReloj['estado'] | null = null;

  function restaurar(ronda: number): Pick<EstadoActivador, 'puntos' | 'activas' | 'largos' | 'seguidores' | 'fila' | 'espera' | 'donantes'> {
    const guardado = leerGuardado<{
      ro: number; p: Record<string, unknown>; a?: Record<string, unknown>; s?: Record<string, unknown>; c?: unknown; e?: Record<string, unknown>; d?: unknown;
    }>(claveGuardado);
    if (guardado?.ro !== ronda) return { puntos: {}, activas: {}, largos: {}, seguidores: {}, fila: [], espera: {}, donantes: {} };
    const puntos: Record<string, number> = {};
    for (const [id, valor] of Object.entries(guardado.p || {})) puntos[id] = Math.max(0, Number(valor) || 0);
    const activas: Record<string, number> = {};
    const ahora = Date.now();
    const largos: Record<string, number> = {};
    for (const [id, fin] of Object.entries(guardado.a || {})) {
      if (Number(fin) > ahora) { activas[id] = Number(fin); largos[id] = Number(fin) - ahora; }
    }
    const seguidores: Record<string, string> = {};
    for (const [persona, id] of Object.entries(guardado.s || {})) if (typeof id === 'string') seguidores[persona] = id;
    const espera: Record<string, number> = {};
    for (const [id, ms] of Object.entries(guardado.e || {})) if (Number(ms) > 0) espera[id] = Number(ms);
    const fila = (Array.isArray(guardado.c) ? guardado.c : []).map(String).filter((id) => espera[id]);
    return { puntos, activas, largos, seguidores, fila, espera, donantes: desempacarDonantes(guardado.d, ahora) };
  }

  /** Guarda puntos y activaciones (estas solo en el modo activador y solo las que siguen vigentes). */
  function guardar(e: Pick<EstadoActivador, 'ronda' | 'puntos' | 'activas' | 'seguidores' | 'segundosActiva' | 'segundosPorMoneda' | 'fila' | 'espera' | 'donantes'>): void {
    if (!e.segundosActiva && !e.segundosPorMoneda) {
      escribirGuardado(claveGuardado, Object.keys(e.seguidores).length ? { ro: e.ronda, p: e.puntos, s: e.seguidores } : { ro: e.ronda, p: e.puntos });
      return;
    }
    const ahora = Date.now();
    const a = Object.fromEntries(Object.entries(e.activas).filter(([, fin]) => fin > ahora));
    const d = empacarDonantes(e.donantes, ahora);
    escribirGuardado(claveGuardado, {
      ro: e.ronda, p: e.puntos, a,
      ...(Object.keys(e.seguidores).length ? { s: e.seguidores } : {}),
      ...(e.fila.length ? { c: e.fila, e: e.espera } : {}),
      ...(Object.keys(d).length ? { d } : {}),
    });
  }

  /** La que está encendida ahora (con `ut` hay una como mucho). */
  function encendida(e: EstadoActivador, ahora: number): string | undefined {
    let mejor: string | undefined;
    for (const [id, fin] of Object.entries(e.activas)) if (fin > ahora && (!mejor || fin > (e.activas[mejor] || 0))) mejor = id;
    return mejor;
  }

  /** Con `ut`: si nadie está encendida, sale la primera de la fila (empieza donde terminó la
   *  anterior, para no dejar huecos; si hace rato que nadie estaba, desde ahora). */
  function avanzar(e: EstadoActivador, ahora: number = Date.now()): EstadoActivador {
    if (!e.unaALaVez || !e.fila.length || encendida(e, ahora)) return e;
    const fila = [...e.fila];
    const espera = { ...e.espera };
    const activas = { ...e.activas };
    const largos = { ...e.largos };
    const donantes = { ...e.donantes };
    const ultimo = Math.max(0, ...Object.values(e.activas));
    let desde = ultimo && ahora - ultimo <= HUECO_MAXIMO_MS ? ultimo : ahora;
    while (fila.length) {
      const id = fila.shift() ?? '';
      const largo = Math.min(MAX_SEGUNDOS_ACTIVA * 1000, espera[id] || 0);
      delete espera[id];
      if (largo <= 0 || !e.integrantes.some((x) => x.id === id)) continue;
      activas[id] = desde + largo;
      largos[id] = largo;
      donantes[id] = encenderDonantes(donantes[id], desde, desde + largo);
      if (desde + largo > ahora) break;
      desde += largo; // ya se le acabó (la fuente estuvo cerrada): sigue la próxima
    }
    return { ...e, fila, espera, activas, largos, donantes };
  }

  let horaFeliz: HoraFeliz | undefined; // la Hora feliz que manda el panel (cfg.hf)
  let precios: Record<string, number> = {}; // precios del Buscador (cfg.pr)

  function aplicarConfig(cfg: ConfigActivador): void {
    horaFeliz = cfg.hf;
    precios = cfg.pr && typeof cfg.pr === 'object' ? cfg.pr : {};
    claveGuardado = `${CLAVE_PUNTOS}${cfg.w || 'url'}`;
    estado.fijar((e) => {
      const nuevaRonda = Number(cfg.ro) || 0;
      const rondaNueva = nuevaRonda !== e.ronda;
      const previo = rondaNueva ? restaurar(nuevaRonda) : e;
      return {
        ...e,
        integrantes: (Array.isArray(cfg.j) ? cfg.j : []).slice(0, MAX_INTEGRANTES).map(normalizarIntegrante),
        reloj: cfg.t && typeof cfg.t === 'object' ? cfg.t : { e: 'listo', d: 300 },
        soloConReloj: cfg.sr === 1,
        sonido: cfg.s !== 0,
        segundosActiva: segundosActiva(cfg),
        segundosPorMoneda: segundosPorMoneda(cfg),
        mostrarPuntos: cfg.ps !== 0,
        cualquierRegalo: cfg.cq === 1,
        unaALaVez: cfg.ut === 1,
        opacidadInactiva: opacidadInactiva(cfg),
        inactivasGris: cfg.gi !== 0,
        modoNumero: modoNumero(cfg),
        liga: normalizarLiga(cfg),
        widget: String(cfg.w || ''),
        titulo: String(cfg.ti || ''),
        ronda: rondaNueva ? nuevaRonda : e.ronda,
        puntos: previo.puntos, activas: previo.activas, largos: previo.largos, seguidores: previo.seguidores, fila: previo.fila, espera: previo.espera, donantes: previo.donantes,
        // Sin «una a la vez», nadie espera (las que esperaban pierden la fila, no sus puntos).
        ...(cfg.ut === 1 ? {} : { fila: [], espera: {}, donantes: sinEspera(previo.donantes) }),
        animarPuntos: false,
        pintadas: e.pintadas + 1,
      };
    });
  }

  /** ¿Cuenta un regalo que llega ahora? Nunca con el tiempo terminado (pasada la gracia). Si no,
   *  siempre; con `sr`, solo con el reloj en marcha (la vista previa no exige `sr`). */
  function cuentaAhora(e: EstadoActivador, ahora: number = Date.now()): boolean {
    if (leerReloj(e.reloj, ahora).estado === 'fin' && !enGracia(e.reloj, ahora)) return false;
    // En modo número solo hay gente unida con la ronda en curso (y la gracia del final).
    if (e.modoNumero && !prueba) return relojCuenta(e.reloj, ahora) || (!e.soloConReloj && rondaEnCurso(e.reloj, ahora));
    return prueba || !e.soloConReloj || relojCuenta(e.reloj, ahora);
  }

  /** Hora (ms) en que se apaga tras un regalo de `monedas` (0 = sin activación). Por monedas, el
   *  tiempo se suma al que le quedaba; fijo, vuelve a empezar desde ahora. */
  function finActivacion(e: EstadoActivador, id: string, monedas: number): number {
    const ahora = Date.now();
    if (e.segundosPorMoneda) {
      const desde = Math.max(ahora, e.activas[id] || 0);
      return Math.min(ahora + MAX_SEGUNDOS_ACTIVA * 1000, Math.round(desde + monedas * e.segundosPorMoneda * 1000));
    }
    return e.segundosActiva ? ahora + e.segundosActiva * 1000 : 0;
  }

  /** La persona que manda un regalo (por su cuenta; las pruebas del panel, por su nombre). */
  const personaDe = (evento: EventoRegalo): string => String(evento.uid || evento.usuario || '');

  /** Con `cq`: la integrante que esta persona activó por última vez (si sigue en la lista). */
  function suIntegrante(e: EstadoActivador, persona: string): IntegranteActivador | undefined {
    if (!persona) return undefined;
    if (!e.modoNumero && (!e.cualquierRegalo || !(e.segundosActiva || e.segundosPorMoneda))) return undefined;
    const id = e.seguidores[persona];
    return id ? e.integrantes.find((x) => x.id === id) : undefined;
  }

  function alRegalo(evento: EventoRegalo): void {
    const e = avanzar(estado.obtener());
    const persona = personaDe(evento);
    // El regalo es el activador de una (en modo número ningún regalo lo es: solo el número escrito).
    const propia = e.modoNumero ? undefined : buscarPorRegalo(e.integrantes, evento);
    const j = propia || suIntegrante(e, persona);
    if (!j || !cuentaAhora(e)) return;

    // Con `cq`, quien envía el activador de una queda con ella (o se cambia a ella).
    let seguidores = e.seguidores;
    if (propia && e.cualquierRegalo && persona && seguidores[persona] !== propia.id) {
      seguidores = { ...seguidores, [persona]: propia.id };
      const personas = Object.keys(seguidores);
      if (personas.length > MAX_SEGUIDORES) for (const vieja of personas.slice(0, personas.length - MAX_SEGUIDORES)) delete seguidores[vieja];
    }

    const imagenesAprendidas = propia && evento.imagen && !j.imagen && !e.imagenesAprendidas[j.id]
      ? { ...e.imagenesAprendidas, [j.id]: evento.imagen }
      : e.imagenesAprendidas;

    // TikTok no siempre manda el precio: entonces vale lo configurado en el panel (su activador)
    // o, si es otro regalo, el precio del Buscador de regalos.
    const precio = Number(evento.diamantes) || (propia ? j.valor : Number(precios[String(evento.giftId ?? '')])) || 1;
    const monedas = precio * Math.max(1, Number(evento.cantidad) || 1);
    const suma = monedas * multiplicador(horaFeliz); // Hora feliz: x veces
    const puntos = { ...e.puntos, [j.id]: (e.puntos[j.id] || 0) + suma };
    // Una a la vez: si otra está encendida, el tiempo de esta queda en espera y ella entra a la fila.
    const otra = e.unaALaVez && (e.segundosActiva || e.segundosPorMoneda) ? encendida(e, Date.now()) : undefined;
    let { fila, espera } = e;
    let activas = e.activas;
    let largos = e.largos;
    let donantes = e.donantes;
    const enEspera = Boolean(otra && otra !== j.id);
    if (enEspera) {
      const tiempo = e.segundosPorMoneda
        ? Math.min(MAX_SEGUNDOS_ACTIVA * 1000, Math.round((espera[j.id] || 0) + monedas * e.segundosPorMoneda * 1000))
        : e.segundosActiva * 1000;
      espera = { ...espera, [j.id]: tiempo };
      if (!fila.includes(j.id)) fila = [...fila, j.id];
    } else {
      const fin = finActivacion(e, j.id, monedas);
      if (fin) {
        activas = { ...e.activas, [j.id]: fin };
        largos = { ...e.largos, [j.id]: fin - Date.now() };
      }
    }
    // Quien dona se ve debajo de ella el mismo tiempo que aportó.
    const ms = e.segundosPorMoneda ? Math.round(monedas * e.segundosPorMoneda * 1000) : e.segundosActiva * 1000;
    if (persona && ms > 0) {
      const aporte = { clave: persona, nombre: String(evento.usuario || ''), foto: evento.foto, ms, suma: e.segundosPorMoneda > 0, enEspera, tope: activas[j.id] || 0 };
      donantes = { ...donantes, [j.id]: aportar(donantes[j.id], aporte, Date.now()) };
    }
    guardar({ ...e, puntos, activas, seguidores, fila, espera, donantes });
    estado.fijar({
      ...e, puntos, activas, largos, seguidores, fila, espera, donantes, imagenesAprendidas, animarPuntos: true,
      // Con una imagen nueva, el original repinta todas las tarjetas.
      pintadas: imagenesAprendidas !== e.imagenesAprendidas ? e.pintadas + 1 : e.pintadas,
      golpes: { ...e.golpes, [j.id]: (e.golpes[j.id] || 0) + 1 },
    });
  }

  /** Modo número: quien escribe el número de una bailarina (con la ronda en curso) queda con ella. */
  function alChat(evento: EventoChat): void {
    const e = estado.obtener();
    if (!e.modoNumero || !(prueba || rondaEnCurso(e.reloj))) return;
    const persona = String(evento.uid || evento.usuario || '');
    const j = e.integrantes[equipoPorNumero(evento.texto, e.integrantes.map((x) => x.numeros))];
    if (!persona || !j || e.seguidores[persona] === j.id) return;
    const seguidores = { ...e.seguidores };
    delete seguidores[persona]; // al final: es la más reciente
    seguidores[persona] = j.id;
    const personas = Object.keys(seguidores);
    if (personas.length > MAX_SEGUIDORES) for (const vieja of personas.slice(0, personas.length - MAX_SEGUIDORES)) delete seguidores[vieja];
    guardar({ ...e, seguidores });
    estado.fijar({ ...e, seguidores });
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig,
    alEvento(evento) {
      if (evento.tipo === 'regalo') alRegalo(evento);
      else if (evento.tipo === 'chat') alChat(evento);
    },
    alTic() {
      const e = estado.obtener();
      const siguiente = avanzar(e);
      if (siguiente === e) return;
      guardar(siguiente);
      estado.fijar(siguiente);
    },
    alPintarReloj({ estado: estadoReloj }) {
      document.body.classList.toggle('final', estadoReloj === 'fin');
      if (estado.obtener().sonido && estadoReloj === 'fin' && estadoAnterior === 'corre') sonar({ frecuencia: 523, duracion: 0.9, subida: 2 });
      estadoAnterior = estadoReloj;
    },
  };
}
