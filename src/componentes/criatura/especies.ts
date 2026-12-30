// =============================================================================
// componentes/criatura/especies.ts — Las criaturas fantásticas: qué se puede elegir y cómo crecen
//
// Una criatura = ESPECIE (decide por dónde evoluciona: a la dragona le crecen los cuernos y las
// alas, al zorro le salen colas, al ciervo le florece la cornamenta…) + lo que elige la persona:
// cuatro colores, dibujo de la piel, ojos, accesorio y magia. La dibuja Criatura.tsx.
//
// En la configuración de los widgets va compacta (NO renombrar las claves):
//   es = especie · c1 cuerpo · c2 detalle (alas, crin, orejas) · c3 ojos · c4 magia
//   mk = dibujo de la piel · oj = forma de los ojos · ac = accesorio · pw = magia
//
// Niveles (Mascotas de bailarinas): 0 = huevo; 1 a 5 = las cinco formas; desde el 6 sigue en su
// forma final y gana una estrella de ascensión por nivel (nunca deja de crecer).
// Secciones: 1. Opciones · 2. Especies · 3. Normalizar · 4. Niveles
// =============================================================================


// -----------------------------------------------------------------------------
// 1. Opciones
// -----------------------------------------------------------------------------

export const ESPECIES = ['dragon', 'fenix', 'unicornio', 'kitsune', 'gato', 'ajolote', 'ciervo'] as const;
export type Especie = (typeof ESPECIES)[number];

export const PIELES = [['lisa', 'Lisa'], ['manchas', 'Manchas'], ['rayas', 'Rayas'], ['estrellas', 'Estrellas'], ['corazones', 'Corazones']] as const;
export type Piel = (typeof PIELES)[number][0];

export const OJOS = [['dulces', 'Dulces'], ['brillantes', 'Con estrella'], ['felinos', 'Felinos']] as const;
export type Ojos = (typeof OJOS)[number][0];

export const ACCESORIOS = [
  ['ninguno', 'Ninguno'], ['mono', 'Moño'], ['flor', 'Flor'], ['gafas', 'Gafas'], ['bufanda', 'Bufanda'], ['audifonos', 'Audífonos'],
] as const;
export type Accesorio = (typeof ACCESORIOS)[number][0];

export const MAGIAS = [
  ['fuego', 'Fuego'], ['hielo', 'Hielo'], ['estrellas', 'Estrellas'], ['flores', 'Pétalos'], ['rayos', 'Rayos'], ['burbujas', 'Burbujas'],
] as const;
export type Magia = (typeof MAGIAS)[number][0];

/** El aspecto de una criatura (también es lo que viaja en la configuración). */
export interface Aspecto {
  es: Especie;
  c1: string;
  c2: string;
  c3: string;
  c4: string;
  mk: Piel;
  oj: Ojos;
  ac: Accesorio;
  pw: Magia;
}


// -----------------------------------------------------------------------------
// 2. Especies
// -----------------------------------------------------------------------------

export const ETAPA_MAX = 5;
export type Etapa = 0 | 1 | 2 | 3 | 4 | 5;

export interface DatosEspecie {
  nombre: string;
  /** Por dónde evoluciona (para el panel). */
  evoluciona: string;
  /** El nombre de cada una de sus cinco formas. */
  formas: readonly [string, string, string, string, string];
  /** Con qué aspecto empieza al elegirla (después todo se puede cambiar). */
  base: Omit<Aspecto, 'es'>;
}

const base = (c1: string, c2: string, c3: string, c4: string, pw: Magia, mk: Piel = 'lisa'): DatosEspecie['base'] =>
  ({ c1, c2, c3, c4, mk, oj: 'dulces', ac: 'ninguno', pw });

export const DATOS_ESPECIE: Record<Especie, DatosEspecie> = {
  dragon: {
    nombre: 'Dragón',
    evoluciona: 'Le crecen los cuernos, las púas y las alas',
    formas: ['Chispita', 'Dragoncito', 'Dragón alado', 'Guardián de fuego', 'Dragón ancestral'],
    base: base('#7C5CE0', '#FF9D5C', '#F2A71B', '#FF6A3D', 'fuego'),
  },
  fenix: {
    nombre: 'Fénix',
    evoluciona: 'Le crecen la cresta, las alas y la cola de plumas',
    formas: ['Polluelo de brasa', 'Llamita', 'Ave de fuego', 'Fénix solar', 'Fénix eterno'],
    base: base('#FF7A3D', '#FFC93D', '#B3261E', '#FFB020', 'fuego'),
  },
  unicornio: {
    nombre: 'Unicornio',
    evoluciona: 'Le crecen el cuerno y la crin, y después le salen alas',
    formas: ['Potrillo', 'Cuernito', 'Unicornio', 'Alicornio', 'Alicornio celestial'],
    base: base('#F6EEFF', '#FF8AC4', '#8C5CF0', '#FFD76A', 'estrellas'),
  },
  kitsune: {
    nombre: 'Zorro de nueve colas',
    evoluciona: 'Le salen más colas: 1, 3, 5, 7 y 9',
    formas: ['Zorrito', 'Zorro de 3 colas', 'Zorro de 5 colas', 'Zorro espiritual', 'Zorro de nueve colas'],
    base: base('#FF9A4A', '#FFF3E0', '#3F8FD8', '#5CC8FF', 'fuego'),
  },
  gato: {
    nombre: 'Gato lunar',
    evoluciona: 'La luna crece con él hasta darle alas de noche',
    formas: ['Gatito', 'Gato de luna', 'Gato estelar', 'Guardián de la noche', 'Rey de la luna'],
    base: base('#4B4A8F', '#C9B6FF', '#FFD34D', '#FFE28A', 'estrellas', 'estrellas'),
  },
  ajolote: {
    nombre: 'Ajolote marino',
    evoluciona: 'Le crecen las branquias, las aletas y su corona de coral',
    formas: ['Gotita', 'Ajolotito', 'Ajolote de coral', 'Espíritu del mar', 'Señor de los mares'],
    base: base('#FFB3CC', '#FF6F9F', '#2C6E9E', '#6FE3F2', 'burbujas'),
  },
  ciervo: {
    nombre: 'Ciervo del bosque',
    evoluciona: 'Su cornamenta se ramifica y florece',
    formas: ['Brotecito', 'Cervatillo', 'Ciervo en flor', 'Guardián del bosque', 'Espíritu ancestral'],
    base: base('#C98B5A', '#7CC76B', '#4A7F3A', '#C6F27A', 'flores', 'manchas'),
  },
};

/** El aspecto con que empieza una especie. */
export const aspectoDe = (es: Especie): Aspecto => ({ es, ...DATOS_ESPECIE[es].base });


// -----------------------------------------------------------------------------
// 3. Normalizar (lo que llega de una URL o de Supabase puede venir incompleto)
// -----------------------------------------------------------------------------

const color = (c: unknown, si: string): string => (/^#[0-9a-f]{6}$/i.test(String(c)) ? String(c) : si);
const deLista = <T extends string>(lista: ReadonlyArray<readonly [T, string]>, v: unknown, si: T): T =>
  lista.find(([id]) => id === v)?.[0] ?? si;

export function normalizarAspecto(a: Partial<Record<keyof Aspecto, unknown>> | undefined, si: Especie = 'dragon'): Aspecto {
  const es = ESPECIES.find((e) => e === a?.es) ?? si;
  const b = DATOS_ESPECIE[es].base;
  return {
    es,
    c1: color(a?.c1, b.c1), c2: color(a?.c2, b.c2), c3: color(a?.c3, b.c3), c4: color(a?.c4, b.c4),
    mk: deLista(PIELES, a?.mk, b.mk), oj: deLista(OJOS, a?.oj, b.oj), ac: deLista(ACCESORIOS, a?.ac, b.ac), pw: deLista(MAGIAS, a?.pw, b.pw),
  };
}


// -----------------------------------------------------------------------------
// 4. Niveles por diamantes
// -----------------------------------------------------------------------------

export interface NivelCriatura {
  /** 0 = huevo · 1 = desbloqueada · 2, 3… = una más por cada evolución. */
  nivel: number;
  /** La forma que se dibuja (0 a 5). */
  etapa: Etapa;
  /** Estrellas de ascensión: niveles después de la forma final. */
  estrellas: number;
  /** De 0 a 1: cuánto lleva hacia el siguiente nivel. */
  progreso: number;
  /** Diamantes del siguiente nivel. */
  siguiente: number;
}

/** Con `desbloqueo` diamantes nace; cada `porEvolucion` más, evoluciona. */
export function nivelCriatura(diamantes: number, desbloqueo: number, porEvolucion: number): NivelCriatura {
  const d = Math.max(0, Number(diamantes) || 0);
  const primero = Math.max(1, desbloqueo);
  const paso = Math.max(1, porEvolucion);
  const nivel = d < primero ? 0 : 1 + Math.floor((d - primero) / paso + 1e-9);
  const desde = nivel === 0 ? 0 : primero + (nivel - 1) * paso;
  const siguiente = primero + nivel * paso;
  return {
    nivel,
    etapa: Math.min(ETAPA_MAX, nivel) as Etapa,
    estrellas: Math.max(0, nivel - ETAPA_MAX),
    progreso: Math.min(1, (d - desde) / (siguiente - desde)),
    siguiente,
  };
}

/** «Huevo de dragón», «Dragoncito», «Dragón ancestral ★2». */
export function nombreForma(es: Especie, etapa: number, estrellas = 0): string {
  const d = DATOS_ESPECIE[es];
  if (etapa <= 0) return `Huevo de ${d.nombre.toLowerCase()}`;
  const forma = d.formas[Math.min(ETAPA_MAX, etapa) - 1] ?? '';
  return estrellas > 0 ? `${forma} ★${estrellas}` : forma;
}
