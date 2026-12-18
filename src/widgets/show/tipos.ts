// =============================================================================
// widgets/show/tipos.ts — Tipos del «Show por rondas» (show.html)
//
// Port del proyecto de pruebas aurea-tools (packages/core/src/tipos.ts, 2026-12-18). Cambios:
//   - cada bailarina trae su NÚMERO (el sorteo global de las competencias, panel/numeros.ts) y el
//     id de su foto (`fotoId`, como en los demás juegos: la foto se busca con useFotos);
//   - los regalos ya llegan contados una vez (rastreadorRegalos): sin `inicioRacha`;
//   - la liga de la semana no vive aquí: el motor avisa (Anotacion) y el widget la anota en Supabase.
// Secciones: 1. Básicos · 2. Programa · 3. Configuración · 4. Eventos · 5. Resultados
// =============================================================================


// -----------------------------------------------------------------------------
// 1. Básicos
// -----------------------------------------------------------------------------

/** Milisegundos desde la época Unix. */
export type Ms = number;

export interface Bailarina {
  id: string;
  nombre: string;
  color: string;
  /** Su número (el que el público escribe en el chat para unirse). */
  numero: number;
  /** Id de su foto (useFotos). Sin foto, se dibuja su inicial sobre su color. */
  fotoId?: string;
}

/** Quien apoya: se reconoce por su uid, nunca por el nombre visible. */
export interface Persona {
  uid: string;
  apodo: string;
  /** Foto de perfil de TikTok (https). */
  foto?: string;
  /** El @ de TikTok, para la lista de ocultos. */
  usuario?: string;
}


// -----------------------------------------------------------------------------
// 2. Programa
// -----------------------------------------------------------------------------

/**
 * Fases del programa. Las que suman puntos son ronda, taps, remontada y repechaje;
 * valida, confirma y resultado cierran; mvp muestra a los MVP; podio cierra el show.
 */
export type TipoFase =
  | 'pausa'
  | 'prep'
  | 'ronda'
  | 'taps'
  | 'remontada'
  | 'repechaje'
  | 'valida'
  | 'confirma'
  | 'resultado'
  | 'mvp'
  | 'podio';

/** A qué competencia pertenece cada fase. */
export type Juego = 'ronda' | 'taps' | 'remontada' | 'repechaje';

export type Formato = 'rondas' | 'elim';

export interface Fase {
  tipo: TipoFase;
  /** Duración en segundos. */
  s: number;
  /** Bloque al que pertenece (un número único por competencia del show). */
  ronda: number;
  /** Número que se muestra: «RONDA 3». */
  n: number;
  /** La FINAL (o la remontada, en eliminación). */
  final: boolean;
  juego: Juego;
  /** Bailarina de la remontada o del repechaje. */
  b?: string;
}

/** El programa guarda horas, no cuentas: una recarga vuelve a la misma fase. */
export interface Programa {
  ini: Ms;
  pausadoEn: Ms | null;
  fases: Fase[];
}

export interface FaseActual {
  indice: number;
  fase: Fase;
  inicio: Ms;
  fin: Ms;
  restante: Ms;
  transcurrido: Ms;
  /** Ya pasaron todas las fases. */
  terminado: boolean;
}


// -----------------------------------------------------------------------------
// 3. Configuración
// -----------------------------------------------------------------------------

export interface Duraciones {
  pausa: number;
  prep: number;
  ronda: number;
  valida: number;
  mvp: number;
  podio: number;
  remontada: number;
}

/** Wins por tipo: ronda, FINAL, campeona del show, ronda de taps, remontada y repechaje. */
export interface ValoresWins {
  r: number;
  f: number;
  s: number;
  t: number;
  m: number;
  p: number;
}

export type TipoComodin = 'turbo' | 'escudo' | 'congelar';

export interface Comodin {
  /** giftId del regalo que lo activa (texto, como llega de TikTok). */
  g: string;
  k: TipoComodin;
  /** Segundos que dura (turbo y congelar). */
  d: number;
}

export interface Config {
  bailarinas: Bailarina[];
  /** rondas: serie con puntos por puesto; elim: sale la última cada ronda y la final es una remontada. */
  formato: Formato;
  rondas: number;
  dur: Duraciones;
  /** Taps por punto. */
  lx: number;
  /** Puntos de serie por puesto. */
  pp: number[];
  /** La FINAL reparte el doble de puntos de serie. */
  fd: boolean;
  wv: ValoresWins;
  burbujas: {
    activas: boolean;
    /** Lugares por bailarina (el primero es del MVP en curso). */
    lugares: number;
    /** Segundos sin aportar para que una burbuja se vaya. */
    vida: number;
  };
  /** Fase MVP después de cada validación. */
  mvp: boolean;
  /** uid, apodo o @usuario de quien no quiere salir en pantalla. */
  ocultos: string[];
  /** Ordenar la barra por puntos. */
  ordenarBarra: boolean;
  /** Ventana x3 en los últimos segundos de la FINAL (o de la remontada). */
  vx: { activa: boolean; x: number; s: number; av: number };
  /** Reto de asientos: n personas distintas con un regalo de min monedas en s segundos dan x durante d segundos. */
  asientos: { activa: boolean; n: number; s: number; x: number; d: number; min: number; en: number };
  /** Ronda relámpago de taps antes de la FINAL (formato por rondas). */
  tapsRonda: { activa: boolean; s: number; pr: number };
  comodines: Comodin[];
  pronostico: { activo: boolean; pf: string };
  repechaje: { activo: boolean; s: number; m: number; mm: number; n: number };
  /** Corrige los taps con el total de likes del LIVE (TikTok no manda todos los mensajes). */
  factorEntrega: boolean;
}


// -----------------------------------------------------------------------------
// 4. Eventos que entiende el motor (los arma el widget a partir de los del LIVE)
// -----------------------------------------------------------------------------

export type EventoShow =
  | { tipo: 'chat'; persona: Persona; texto: string; t: Ms }
  | {
      tipo: 'regalo';
      persona: Persona;
      giftId: string;
      /** Unidades que suma este evento. */
      unidades: number;
      /** Monedas reales de esas unidades. */
      monedas: number;
      t: Ms;
    }
  | {
      tipo: 'likes';
      persona: Persona;
      /** Los taps de esta persona en este mensaje (likeCount). */
      cantidad: number;
      /** Total de likes del LIVE que manda TikTok con el mensaje (totalLikeCount). */
      total?: number;
      t: Ms;
    };


// -----------------------------------------------------------------------------
// 5. Resultados
// -----------------------------------------------------------------------------

/** Lo que una persona le dio a una bailarina en la fase. */
export interface Aporte {
  /** Puntos de juego por regalos. */
  reg: number;
  /** Puntos de juego por taps. */
  tap: number;
  /** Taps sin convertir (para mostrar). */
  taps: number;
  /** Monedas reales. */
  monedas: number;
  /** Última vez que subió su total: decide los empates del MVP. */
  t: Ms;
}

export interface MvpInfo {
  persona: Persona;
  puntos: number;
  reg: number;
  tap: number;
  taps: number;
}

export interface ResultadoRonda {
  /** Bloque del programa. */
  ronda: number;
  /** Número que se muestra. */
  n: number;
  juego: Juego;
  final: boolean;
  /** Bailarinas que jugaron esa fase. */
  enJuego: string[];
  puntos: Record<string, number>;
  monedas: Record<string, number>;
  /** Puntos de juego por regalos. */
  regalos: Record<string, number>;
  /** Puntos de juego por taps (ya con el factor de entrega). */
  tapsPts: Record<string, number>;
  /** Taps tal como llegaron. */
  taps: Record<string, number>;
  /** Factor de entrega aplicado a los taps (1 si no hubo corrección). */
  factor: number;
  ganadora: string | null;
  serie: Record<string, number>;
  mvps: Record<string, MvpInfo | null>;
  wins: Record<string, number>;
  /** Eliminación: quién salió (o quién va al repechaje). */
  eliminada: string | null;
  /** La eliminada va al repechaje. */
  repechaje: boolean;
  /** Remontada o repechaje: la bailarina, su rival, la meta y si llegó. */
  b?: string;
  rival?: string | null;
  meta?: number;
  alcanzo?: boolean;
  /** Pronóstico del público: cuántos votaron y cuántos acertaron. */
  pronostico?: { total: number; aciertos: number };
}

/**
 * Lo que el motor le avisa al widget para la Liga de la semana: una competencia cerrada (ronda,
 * FINAL, taps, remontada o repechaje) o la campeona del show. `hora` = cuándo pasó (si el widget
 * se pone al día con un show viejo, no anota lo que ya pasó hace rato).
 */
export type Anotacion =
  | { tipo: 'ronda'; show: string; resultado: ResultadoRonda; hora: Ms }
  | { tipo: 'campeona'; show: string; id: string; wins: number; hora: Ms };
