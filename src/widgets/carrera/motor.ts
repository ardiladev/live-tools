// =============================================================================
// widgets/carrera/motor.ts — Reglas de la "Carrera de regalos" (sin React)
//
// Cada integrante tiene asignado un regalo de TikTok. Cuando alguien lo envía, ese integrante
// suma monedas (precio del regalo × cantidad) y su barra avanza hacia su meta. El reloj de la
// ronda lo maneja el panel (iniciar, pausar, reiniciar) y llega en la configuración.
//
// Reglas (las mismas del widget original, legado/js/widgets/carrera.js):
//   - El regalo se asigna por ID; si ninguno coincide, por el nombre que manda TikTok.
//   - Suma = (precio que manda TikTok, o «Monedas c/u» del panel, o 1) × cantidad (mínimo 1).
//   - Con «solo con el reloj en marcha» (sr ≠ 0) cuenta con el reloj corriendo o en los 3 s de
//     gracia tras el final; en la vista previa (?prueba=1) cuenta siempre.
//   - Los puntos se guardan en este navegador (live-tools:carrera:<w>, o …:url sin `w`) como
//     { ro, p: { id: monedas } }: si OBS recarga la fuente, se conservan. Solo vuelven a 0
//     cuando cambia `ro` (Reiniciar / Nueva ronda).
//   - Si el panel no tenía la imagen del regalo y TikTok la manda, se usa desde ya.
//   - Sonidos: meta alcanzada (660 Hz), "tic" en los últimos 5 s y campana al terminar
//     (solo si se vio terminar).
//   - Modo número (`nm`, 2026-12-14, src/nucleo/numeros.ts): el regalo del integrante ya no cuenta
//     por sí solo. Quien escribe en el chat el número de su bailarina (`nu`), con la ronda en curso,
//     queda con ella y desde ahí CUALQUIER regalo suyo le suma (precio de TikTok, del Buscador `pr`
//     o 1). Si escribe otro número, se cambia. Quién está con quién se guarda con los puntos
//     ({ ro, p, per: [[persona, id]] }) y se olvida con la ronda nueva.
// =============================================================================

import { normalizarLiga, SIN_LIGA, type Liga } from '../../nucleo/liga';
import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { multiplicador, type HoraFeliz } from '../../nucleo/conteo';
import { equipoPorNumero, modoNumero, rondaEnCurso } from '../../nucleo/numeros';
import {
  buscarPorRegalo, escribirGuardado, leerGuardado, prueba, relojCuenta,
} from '../../nucleo/juego';
import { sonar } from '../../nucleo/sonido';
import type { EventoChat, EventoLive, EventoRegalo } from '../../tipos/eventos';
import type { LecturaReloj, RelojRonda } from '../../tipos/reloj';
import {
  MAX_INTEGRANTES, normalizarIntegrante, type ConfigCarrera, type IntegranteCarrera,
} from './config';

export const CLAVE_PUNTOS = 'live-tools:carrera:';
/** Segundos finales con "tic" de aviso. */
export const AVISO_FINAL_S = 5;
/** Personas unidas que se recuerdan por ronda (modo número). */
export const MAX_PERSONAS = 5000;

/** "+25" flotante que sube desde la tarjeta de un integrante. */
export interface SumaFlotante {
  id: number;
  integrante: string;
  suma: number;
}

export interface EstadoCarrera {
  titulo: string;
  integrantes: IntegranteCarrera[];
  reloj: RelojRonda;
  soloConReloj: boolean;
  sonido: boolean;
  ronda: number | null;
  /** id del integrante → monedas en esta ronda. */
  puntos: Record<string, number>;
  /** id → imagen que llegó con un regalo (si el panel no la tenía). */
  imagenesAprendidas: Record<string, string>;
  /** false = el último cambio de puntos vino de la configuración (los números saltan, sin animar). */
  animarPuntos: boolean;
  /** Sube con cada repintado de todas las tarjetas (configuración, imagen aprendida): corta las
   *  cuentas que siguieran a medias, como en el original. */
  pintadas: number;
  sumas: SumaFlotante[];
  /** id → cuántas veces recibió un regalo (reinicia la animación "golpe"). */
  golpes: Record<string, number>;
  /** Modo número: se unen escribiendo el número de una bailarina (se ve sobre su foto). */
  modoNumero: boolean;
  /** Liga de la semana (lg, sm) y el `w` del widget (para anotar cada ronda). */
  liga: Liga;
  widget: string;
}

export interface MotorCarrera extends Observable<EstadoCarrera> {
  aplicarConfig(cfg: ConfigCarrera): void;
  alEvento(evento: EventoLive): void;
  /** Quita un "+N" cuando termina su animación. */
  quitarSuma(id: number): void;
  /** Sonidos del reloj: se llama cuando cambia el estado o el segundo que se muestra. */
  alPintarReloj(lectura: LecturaReloj): void;
}

const ESTADO_INICIAL: EstadoCarrera = {
  titulo: '',
  integrantes: [],
  reloj: { e: 'listo', d: 300 },
  soloConReloj: true,
  sonido: true,
  ronda: null,
  puntos: {},
  imagenesAprendidas: {},
  animarPuntos: false,
  pintadas: 0,
  sumas: [],
  golpes: {},
  modoNumero: false,
  liga: SIN_LIGA,
  widget: '',
};

export function crearMotorCarrera(): MotorCarrera {
  const estado = crearEstadoObservable<EstadoCarrera>(ESTADO_INICIAL);
  let claveGuardado = '';
  let siguienteSuma = 1;
  let estadoAnterior: LecturaReloj['estado'] | null = null;
  let ultimoTic: number | null = null;

  // Modo número: quién está con qué integrante (persona → id). Se olvida con la ronda nueva.
  let personas = new Map<string, string>();

  /** Los puntos guardados de la ronda `ronda` (nada guardado de esta ronda = empieza en 0). */
  function restaurarPuntos(ronda: number): Record<string, number> {
    const guardado = leerGuardado<{ ro: number; p: Record<string, unknown>; per?: unknown[] }>(claveGuardado);
    personas = new Map();
    if (guardado?.ro !== ronda) return {};
    const puntos: Record<string, number> = {};
    for (const [id, valor] of Object.entries(guardado.p || {})) puntos[id] = Math.max(0, Number(valor) || 0);
    for (const fila of (Array.isArray(guardado.per) ? guardado.per : []).slice(-MAX_PERSONAS)) {
      if (Array.isArray(fila) && fila[0] && typeof fila[1] === 'string') personas.set(String(fila[0]), fila[1]);
    }
    return puntos;
  }

  /** Guarda los puntos (y, en modo número, quién está con quién). */
  function guardarPuntos(ronda: number | null, puntos: Record<string, number>): void {
    escribirGuardado(claveGuardado, personas.size ? { ro: ronda, p: puntos, per: [...personas] } : { ro: ronda, p: puntos });
  }

  let horaFeliz: HoraFeliz | undefined; // la Hora feliz que manda el panel (cfg.hf)
  let numero = false; // modo número (`nm`)
  let precios: Record<string, unknown> = {}; // precios del Buscador (cfg.pr), para el modo número

  /** La persona que manda un evento (por su cuenta; las pruebas del panel, por su nombre). */
  const claveDe = (evento: { uid?: string; usuario?: string }): string => String(evento.uid || evento.usuario || '');

  function aplicarConfig(cfg: ConfigCarrera): void {
    horaFeliz = cfg.hf;
    numero = modoNumero(cfg);
    precios = cfg.pr && typeof cfg.pr === 'object' ? cfg.pr : {};
    claveGuardado = `${CLAVE_PUNTOS}${cfg.w || 'url'}`;
    estado.fijar((e) => {
      const nuevaRonda = Number(cfg.ro) || 0;
      const rondaNueva = nuevaRonda !== e.ronda;
      return {
        ...e,
        integrantes: (Array.isArray(cfg.j) ? cfg.j : []).slice(0, MAX_INTEGRANTES).map(normalizarIntegrante),
        reloj: cfg.t && typeof cfg.t === 'object' ? cfg.t : { e: 'listo', d: 300 },
        soloConReloj: cfg.sr !== 0,
        sonido: cfg.s !== 0,
        titulo: String(cfg.ti || ''),
        // Ronda nueva (el panel pulsó "Reiniciar"): los puntos vuelven a 0 (o a lo guardado de esa ronda).
        ronda: rondaNueva ? nuevaRonda : e.ronda,
        puntos: rondaNueva ? restaurarPuntos(nuevaRonda) : e.puntos,
        animarPuntos: false,
        pintadas: e.pintadas + 1,
        modoNumero: numero,
        liga: normalizarLiga(cfg),
        widget: String(cfg.w || ''),
      };
    });
  }

  /** ¿Cuenta un regalo que llega ahora? Con el reloj detenido no (salvo que se desactive la opción). */
  function cuentaAhora(e: EstadoCarrera): boolean {
    // En modo número solo hay gente unida con la ronda en curso: con el tiempo terminado ya no
    // suma nadie (en la ronda siguiente se vuelve a escribir el número).
    if (numero && !prueba) return relojCuenta(e.reloj) || (!e.soloConReloj && rondaEnCurso(e.reloj));
    return prueba || !e.soloConReloj || relojCuenta(e.reloj);
  }

  function alRegalo(evento: EventoRegalo): void {
    const e = estado.obtener();
    // En modo número, el regalo le suma al integrante con quien está la persona (si está con alguien).
    const suyo = numero ? personas.get(claveDe(evento)) : undefined;
    const j = numero ? e.integrantes.find((x) => x.id === suyo) : buscarPorRegalo(e.integrantes, evento);
    if (!j || !cuentaAhora(e)) return;

    // Si el panel no tenía la imagen del regalo y TikTok la manda, se usa desde ya.
    const imagenesAprendidas = !numero && evento.imagen && !j.imagen && !e.imagenesAprendidas[j.id]
      ? { ...e.imagenesAprendidas, [j.id]: evento.imagen }
      : e.imagenesAprendidas;

    // TikTok no siempre manda el precio: entonces vale lo configurado en el panel (en modo número,
    // el precio del Buscador de regalos, porque puede ser cualquier regalo).
    const precio = Number(evento.diamantes) || (numero ? Number(precios[String(evento.giftId ?? '')]) : j.valor) || 1;
    const suma = precio * Math.max(1, Number(evento.cantidad) || 1) * multiplicador(horaFeliz); // Hora feliz: x veces
    const antes = e.puntos[j.id] || 0;
    const puntos = { ...e.puntos, [j.id]: antes + suma };
    guardarPuntos(e.ronda, puntos);

    estado.fijar({
      ...e,
      puntos,
      imagenesAprendidas,
      animarPuntos: true,
      // Con una imagen nueva, el original repinta todas las tarjetas.
      pintadas: imagenesAprendidas !== e.imagenesAprendidas ? e.pintadas + 1 : e.pintadas,
      sumas: [...e.sumas, { id: siguienteSuma++, integrante: j.id, suma }],
      golpes: { ...e.golpes, [j.id]: (e.golpes[j.id] || 0) + 1 },
    });
    if (e.sonido && antes < j.meta && antes + suma >= j.meta) sonar({ frecuencia: 660, duracion: 0.6 });
  }

  /** Modo número: quien escribe el número de una bailarina (con la ronda en curso) queda con ella. */
  function alChat(evento: EventoChat): void {
    const e = estado.obtener();
    if (!numero || !(prueba || rondaEnCurso(e.reloj))) return;
    const clave = claveDe(evento);
    const i = equipoPorNumero(evento.texto, e.integrantes.map((x) => x.numeros));
    const j = e.integrantes[i];
    if (!clave || !j || personas.get(clave) === j.id) return;
    if (!personas.has(clave) && personas.size >= MAX_PERSONAS) return;
    personas.set(clave, j.id);
    guardarPuntos(e.ronda, e.puntos);
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig,
    alEvento(evento) {
      if (evento.tipo === 'regalo') alRegalo(evento);
      else if (evento.tipo === 'chat') alChat(evento);
    },
    quitarSuma(id) {
      estado.fijar((e) => ({ ...e, sumas: e.sumas.filter((s) => s.id !== id) }));
    },
    alPintarReloj({ estado: estadoReloj, restanteMs }) {
      const { sonido } = estado.obtener();
      // "tic" en los últimos segundos y campana al terminar (solo si se vio terminar).
      const segundo = Math.ceil(restanteMs / 1000);
      if (sonido && estadoReloj === 'corre' && segundo <= AVISO_FINAL_S && segundo !== ultimoTic) {
        ultimoTic = segundo;
        sonar({ frecuencia: 990, duracion: 0.08, volumen: 0.08, subida: 1 });
      }
      if (sonido && estadoReloj === 'fin' && estadoAnterior === 'corre') sonar({ frecuencia: 523, duracion: 0.9, subida: 2 });
      estadoAnterior = estadoReloj;
    },
  };
}
