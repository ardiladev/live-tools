// @vitest-environment jsdom
// Pruebas de la Liga de la semana (2026-12-14): quién gana una ronda, qué se anota, cómo se suma
// la tabla (igual que leer_tabla_liga en supabase/liga.sql), la líder, cerrar la semana y que
// cada competencia lea `lg`, `sm` y `bi`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const anotarLiga = vi.fn((..._args: unknown[]) => Promise.resolve(null));
vi.mock('./nube', async (original) => ({
  ...(await original<typeof import('./nube')>()),
  nubeActiva: () => true,
  anotarLiga: (...args: unknown[]) => anotarLiga(...args),
}));

const {
  datosDeRonda, ganadorDe, liderDe, mandarALiga, normalizarIdsBailarinas, normalizarLiga, normalizarTabla, tablaDeRondas,
} = await import('./liga');
const { cerrarSemana, puestosDe } = await import('../panel/datos/liga');
const { normalizarAjustes } = await import('../widgets/liga/config');
const { crearMotorCarrera } = await import('../widgets/carrera/motor');
const { crearMotorBarraActivacion } = await import('../widgets/barraActivacion/motor');

const LIGA = 'liga-de-prueba-123';

beforeEach(() => { localStorage.clear(); anotarLiga.mockClear(); });
afterEach(() => { vi.useRealTimers(); });

describe('quién gana la ronda', () => {
  it('la que más monedas juntó; empate arriba o sin regalos: nadie', () => {
    expect(ganadorDe([50, 80, 10])).toBe(1);
    expect(ganadorDe([80, 80, 10])).toBe(-1);
    expect(ganadorDe([0, 0])).toBe(-1);
    expect(ganadorDe([])).toBe(-1);
    expect(ganadorDe([0, 5])).toBe(1);
  });

  it('se anotan solo los lados con bailarinas; si gana uno sin bailarinas, nadie de la liga suma', () => {
    expect(datosDeRonda('carrera', [
      { bailarinas: ['ana'], monedas: 50 }, { bailarinas: [], monedas: 10 }, { bailarinas: ['bea', 'caro'], monedas: 80.123 },
    ])).toEqual({ c: 'carrera', g: 1, e: [[['ana'], 50], [['bea', 'caro'], 80.12]] });
    expect(datosDeRonda('duelo', [{ bailarinas: ['ana'], monedas: 5 }, { bailarinas: [], monedas: 90 }]))
      .toEqual({ c: 'duelo', g: -1, e: [[['ana'], 5]] });
    expect(datosDeRonda('batalla', [{ bailarinas: [], monedas: 5 }])).toBeNull();
  });
});

describe('configuración', () => {
  it('sin id válido o sin semana, no hay liga', () => {
    expect(normalizarLiga({ lg: LIGA, sm: 1_790_000_000_000 })).toEqual({ id: LIGA, semana: 1_790_000_000_000 });
    expect(normalizarLiga({ lg: LIGA })).toEqual({ id: '', semana: 0 });
    expect(normalizarLiga({ lg: 'x', sm: 5 })).toEqual({ id: '', semana: 0 });
    expect(normalizarLiga(undefined)).toEqual({ id: '', semana: 0 });
  });

  it('los ids de las bailarinas: textos cortos, sin repetir', () => {
    expect(normalizarIdsBailarinas(['a1', 'a1', '', 'con espacio', 7, 'b_2'])).toEqual(['a1', '7', 'b_2']);
    expect(normalizarIdsBailarinas('a1')).toEqual([]);
  });

  it('la Carrera y la Barra leen lg, sm y bi', () => {
    const carrera = crearMotorCarrera();
    carrera.aplicarConfig({ w: 'carrera-w', lg: LIGA, sm: 99, j: [{ i: 'x', n: 'Ana', m: 10, bi: ['ana'] }] });
    expect(carrera.obtener().liga).toEqual({ id: LIGA, semana: 99 });
    expect(carrera.obtener().widget).toBe('carrera-w');
    expect(carrera.obtener().integrantes[0]?.bailarinas).toEqual(['ana']);
    const barra = crearMotorBarraActivacion();
    barra.aplicarConfig({ eq: [{ n: 'A', bi: ['ana', 'bea'] }, { n: 'B' }] });
    expect(barra.obtener().liga).toEqual({ id: '', semana: 0 });
    expect(barra.obtener().equipos.map((e: { bailarinas: string[] }) => e.bailarinas)).toEqual([['ana', 'bea'], []]);
  });
});

describe('anotar la ronda', () => {
  it('una sola vez por ronda y semana, y nunca sin liga', () => {
    const liga = { id: LIGA, semana: 7 };
    const datos = { c: 'carrera', g: 0, e: [[['ana'], 10]] as [string[], number][] };
    mandarALiga(liga, 'w1', 123, datos);
    mandarALiga(liga, 'w1', 123, datos);
    expect(anotarLiga).toHaveBeenCalledTimes(1);
    expect(anotarLiga).toHaveBeenCalledWith(LIGA, 'w1', 123, 7, datos);
    mandarALiga(liga, 'w1', 124, datos); // otra ronda
    mandarALiga({ id: LIGA, semana: 8 }, 'w1', 124, datos); // la misma ronda, ya en otra semana
    mandarALiga({ id: '', semana: 0 }, 'w1', 125, datos); // sin liga
    mandarALiga(liga, 'w1', 126, null); // nada que anotar
    mandarALiga(liga, undefined, 127, datos); // sin widget
    expect(anotarLiga).toHaveBeenCalledTimes(3);
  });
});

describe('la tabla', () => {
  const rondas = [
    { c: 'carrera', g: 1, e: [[['ana'], 50], [['bea'], 80]] as [string[], number][] },
    { c: 'carrera', g: -1, e: [[['ana'], 10], [['bea'], 10]] as [string[], number][] },
    { c: 'duelo', g: 0, e: [[['ana', 'caro'], 101], [['bea'], 30]] as [string[], number][] },
  ];

  it('suma como leer_tabla_liga: victorias, monedas repartidas en el equipo, rondas jugadas', () => {
    // Los mismos números que dio la prueba del SQL con PGlite.
    expect(tablaDeRondas(rondas)).toEqual([
      { b: 'bea', v: 1, m: 120, j: 3 },
      { b: 'ana', v: 1, m: 110.5, j: 3 },
      { b: 'caro', v: 1, m: 50.5, j: 1 },
    ]);
  });

  it('el Show por rondas: cada victoria vale su peso `p` y el premio de la campeona no es ronda jugada', () => {
    const show = [
      { c: 'show', g: 0, e: [[['ana'], 30], [['bea'], 10]] as [string[], number][], p: 1, n: 'Ronda 1' },
      { c: 'show', g: 1, e: [[['ana'], 5], [['bea'], 50]] as [string[], number][], p: 2, n: 'FINAL' },
      { c: 'show', g: 0, e: [[['bea'], 0]] as [string[], number][], p: 3, x: 1 as const, n: 'Campeona del show' },
      { c: 'show', g: 0, e: [[['ana'], 1]] as [string[], number][], p: 99 }, // como mucho 10
    ];
    expect(tablaDeRondas(show)).toEqual([
      { b: 'bea', v: 5, m: 60, j: 2 },
      { b: 'ana', v: 11, m: 36, j: 3 },
    ].sort((x, y) => y.v - x.v));
    // Sin `p` (las demás competencias), 1 victoria.
    expect(tablaDeRondas([{ c: 'carrera', g: 0, e: [[['ana'], 1]] }])[0]?.v).toBe(1);
    expect(tablaDeRondas([{ c: 'show', g: 0, e: [[['ana'], 1]], p: 0 }])[0]?.v).toBe(0);
  });

  it('normaliza lo que llega de Supabase y lo ordena', () => {
    expect(normalizarTabla([{ b: 'x', v: 1, m: 5, j: 1 }, { b: '', v: 9 }, { b: 'y', v: '2', m: 1, j: 2 }, null]))
      .toEqual([{ b: 'y', v: 2, m: 1, j: 2 }, { b: 'x', v: 1, m: 5, j: 1 }]);
    expect(normalizarTabla(null)).toEqual([]);
  });

  it('la líder: la primera con victorias, salvo empate exacto', () => {
    expect(liderDe(tablaDeRondas(rondas))).toBe('bea');
    expect(liderDe([{ b: 'a', v: 2, m: 10, j: 2 }, { b: 'b', v: 2, m: 10, j: 2 }])).toBe('');
    expect(liderDe([{ b: 'a', v: 0, m: 10, j: 2 }])).toBe('');
    expect(liderDe([])).toBe('');
  });

  it('los puestos: empatadas en victorias y monedas comparten puesto', () => {
    expect(puestosDe([
      { b: 'a', v: 3, m: 9, j: 1 }, { b: 'b', v: 2, m: 5, j: 1 }, { b: 'c', v: 2, m: 5, j: 1 }, { b: 'd', v: 1, m: 0, j: 1 },
    ])).toEqual([1, 2, 2, 4]);
  });
});

describe('cerrar la semana', () => {
  it('guarda la tabla con los nombres y corona a la primera', () => {
    const tabla = tablaDeRondas([{ c: 'carrera', g: 0, e: [[['ana'], 50], [['bea'], 10]] }]);
    const { semana, campeona } = cerrarSemana({ semana: 100, numero: 3 }, tabla, (id) => id.toUpperCase(), 500);
    expect(semana).toEqual({ numero: 3, desde: 100, hasta: 500, campeona: 'ana', tabla: [
      { b: 'ana', v: 1, m: 50, j: 1, n: 'ANA' }, { b: 'bea', v: 0, m: 10, j: 1, n: 'BEA' },
    ] });
    expect(campeona).toEqual({ id: 'ana', nombre: 'ANA', victorias: 1, monedas: 50, semana: 3 });
  });

  it('sin victorias no hay campeona', () => {
    expect(cerrarSemana({ semana: 1, numero: 1 }, [], String).campeona).toBeNull();
  });

  it('el widget normaliza la campeona y el cartel', () => {
    const a = normalizarAjustes({ sn: 4, mx: 40, mo: 0, ca: { n: 'Ana', v: 6, m: 1200.5, s: 3 }, ch: 99, bl: [{ i: 'a', n: 'Ana' }, { n: 'sin id' }] });
    expect(a.maximo).toBe(12);
    expect(a.monedas).toBe(false);
    expect(a.campeona).toMatchObject({ nombre: 'Ana', victorias: 6, monedas: 1200.5, semana: 3, color: '#D4AF37' });
    expect(a.cartelHasta).toBe(99);
    expect(a.bailarinas.map((b) => b.id)).toEqual(['a']);
  });
});
