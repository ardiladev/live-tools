// =============================================================================
// widgets/duelo/serie.ts — Cuántas rondas se disputan en el Duelo VS y quién lleva cuántas (puro)
//
// El panel elige `mj` (1, 3 o 5: ronda única, mejor de 3 o mejor de 5). Solo el widget sabe quién gana
// cada ronda, así que la cuenta la lleva él: { ronda (ro): lado ganador }, guardada en el navegador de
// OBS (una recarga no la pierde). Reglas:
//   - cuentan las rondas que empezaron desde `se` (cuándo empezó la serie) y con las mismas bailarinas;
//   - una ronda empatada no cuenta para nadie: se vuelve a jugar;
//   - `an` = la ronda que el panel mandó repetir: su victoria se quita;
//   - con la serie ya ganada, la ronda siguiente empieza una serie nueva.
// Sin `mj` (URLs viejas) no hay serie y no se ve nada.
// =============================================================================

export const MEJOR_DE = [1, 3, 5] as const;
export type MejorDe = (typeof MEJOR_DE)[number];

export interface RegistroSerie {
  /** Cuándo empezó la serie (`se`). */
  se: number;
  /** Quiénes la juegan (ids de las bailarinas de cada lado). */
  eq: string;
  /** Lado ganador (0 o 1) de cada ronda terminada, por su `ro`. */
  g: Record<string, 0 | 1>;
}

export interface MarcadorSerie {
  mejorDe: MejorDe;
  /** Rondas que hay que ganar para llevarse la serie. */
  meta: number;
  victorias: [number, number];
  /** La ronda que se está jugando (o la que acaba de terminar). */
  numero: number;
  /** Quién ganó la serie, o null si sigue. */
  ganador: 0 | 1 | null;
  /** A las dos les falta una: la que gane esta ronda gana la serie. */
  decisiva: boolean;
}

/** Lo que haya llegado en `mj`: 1, 3, 5 o null (sin serie). */
export const mejorDeDe = (mj: unknown): MejorDe | null => MEJOR_DE.find((n) => n === mj) ?? null;

export const metaDe = (mejorDe: MejorDe): number => (mejorDe + 1) / 2;

function contar(g: RegistroSerie['g'], sin?: number): [number, number] {
  const v: [number, number] = [0, 0];
  for (const [ro, lado] of Object.entries(g)) if (Number(ro) !== sin) v[lado] += 1;
  return v;
}

/** El registro que vale para la ronda `ronda`: limpio si la serie es otra o si la anterior ya se decidió. */
export function registroVigente(previo: Partial<RegistroSerie> | null | undefined, { se, eq, mejorDe, ronda, anulada = -1 }: {
  se: number; eq: string; mejorDe: MejorDe; ronda: number; anulada?: number;
}): RegistroSerie {
  const g: RegistroSerie['g'] = {};
  if (previo?.se === se && previo.eq === eq && previo.g && typeof previo.g === 'object') {
    for (const [ro, lado] of Object.entries(previo.g)) {
      if ((lado === 0 || lado === 1) && Number(ro) >= se && Number(ro) !== anulada) g[ro] = lado;
    }
  }
  if (Math.max(...contar(g, ronda)) >= metaDe(mejorDe)) {
    const esta = g[ronda];
    return { se, eq, g: esta === undefined ? {} : { [ronda]: esta } };
  }
  return { se, eq, g };
}

/** Anota quién ganó la ronda (una sola vez; las de antes de la serie no cuentan). */
export function conGanador(registro: RegistroSerie, ronda: number, ganador: number | null): RegistroSerie {
  if ((ganador !== 0 && ganador !== 1) || ronda < registro.se || registro.g[ronda] !== undefined) return registro;
  return { ...registro, g: { ...registro.g, [ronda]: ganador } };
}

export function marcadorDe(registro: RegistroSerie, mejorDe: MejorDe, ronda: number): MarcadorSerie {
  const victorias = contar(registro.g);
  const meta = metaDe(mejorDe);
  const jugadas = victorias[0] + victorias[1];
  const ganador = victorias[0] >= meta ? 0 : victorias[1] >= meta ? 1 : null;
  return {
    mejorDe,
    meta,
    victorias,
    numero: registro.g[ronda] === undefined ? Math.min(jugadas + 1, mejorDe) : jugadas,
    ganador,
    decisiva: mejorDe > 1 && ganador === null && victorias[0] === meta - 1 && victorias[1] === meta - 1,
  };
}
