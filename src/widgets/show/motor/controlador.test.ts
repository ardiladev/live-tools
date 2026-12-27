// @vitest-environment jsdom
// Pruebas del widget «Show por rondas» fuera de React (controlador.ts y config.ts): eventos del
// LIVE → motor, órdenes del panel (una vez cada una, a su hora), ponerse al día con un show que
// empezó antes, guardar en este navegador y lo que se anota en la Liga de la semana.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const anotarLiga = vi.fn((..._args: unknown[]) => Promise.resolve(null));
const enviados: unknown[] = [];
vi.mock('../../../nucleo/nube', async (original) => ({
  ...(await original<typeof import('../../../nucleo/nube')>()),
  nubeActiva: () => true,
  anotarLiga: (...args: unknown[]) => anotarLiga(...args),
  abrirCanalShow: () => Promise.resolve({ enviar: (d: unknown) => { enviados.push(d); }, cerrar: () => {} }),
}));

const { crearControlShow, datosDeAnotacion, eventoDelMotor, monedasDe, personaDe } = await import('./controlador');
const { configDelMotor, ordenesDe } = await import('./config');
type ConfigShow = import('./config').ConfigShow;

const B = [
  { i: 'ana', n: 'Ana', c: '#ff0000', nu: 4 },
  { i: 'bea', n: 'Bea', c: '#00ff00', nu: 9 },
];
// Rondas: pausa 0-2 s, prep 2-3, ronda 3-13, valida 13-15; FINAL desde 15 s (ronda 18-28, valida 28-30); podio 30-35.
const CF = { rondas: 2, mvp: false, dur: { pausa: 2, prep: 1, ronda: 10, valida: 2, mvp: 4, podio: 5, remontada: 10 } };

beforeEach(() => {
  localStorage.clear();
  anotarLiga.mockClear();
  enviados.length = 0;
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});
afterEach(() => { vi.useRealTimers(); });

const cfg = (extra: Partial<ConfigShow> = {}): ConfigShow => ({ w: 'show-1', b: B, cf: CF, ...extra } as ConfigShow);
const puntos = (c: ReturnType<typeof crearControlShow>) =>
  Object.fromEntries((c.obtener().publico.show?.bailarinas ?? []).map((b) => [b.id, b.puntos]));

describe('del LIVE al motor', () => {
  it('convierte chat, regalos (con el precio del catálogo) y taps', () => {
    expect(monedasDe({ diamantes: 5, cantidad: 3 }, {})).toBe(15);
    expect(monedasDe({ giftId: '77', cantidad: 2 }, { 77: 30 })).toBe(60);
    expect(monedasDe({ giftId: '78' }, {})).toBe(1);
    expect(personaDe({ usuario: 'Ana', uid: '123', cuenta: 'ana.tk', foto: 'https://x/y.jpg' }))
      .toEqual({ uid: '123', apodo: 'Ana', usuario: 'ana.tk', foto: 'https://x/y.jpg' });
    expect(personaDe({ usuario: 'Ana', foto: 'javascript:alert(1)' })).toEqual({ uid: '@Ana', apodo: 'Ana' });
    expect(eventoDelMotor({ tipo: 'chat', usuario: 'Ana', texto: '4' }, {}, 5)).toMatchObject({ tipo: 'chat', texto: '4', t: 5 });
    expect(eventoDelMotor({ tipo: 'like', usuario: 'Ana', cantidad: 100, total: 900, propios: 15 }, {}, 5))
      .toMatchObject({ tipo: 'likes', cantidad: 15, total: 900 });
    expect(eventoDelMotor({ tipo: 'like', usuario: 'Ana', cantidad: 0, total: 0, propios: 0 }, {}, 5)).toBeNull();
    expect(eventoDelMotor({ tipo: 'regalo', usuario: 'Ana', giftId: '5', nombre: 'R', cantidad: 4, diamantes: 0, imagen: '' }, { 5: 10 }, 5))
      .toMatchObject({ tipo: 'regalo', giftId: '5', unidades: 4, monedas: 40 });
  });

  it('las órdenes válidas, en orden; las bailarinas solo si hay al menos dos', () => {
    expect(ordenesDe([[5, 'saltar'], [2, 'pausar'], [3, 'otra'], 'x', [0, 'pausar'], [4, 'eliminar', 'ana']]))
      .toEqual([[2, 'pausar'], [4, 'eliminar', 'ana'], [5, 'saltar']]);
    expect(configDelMotor({ b: [B[0]!] } as ConfigShow).bailarinas).toBeUndefined();
    expect(configDelMotor({ b: [...B, { i: 'x', n: 'X', c: '#000', nu: 1, f: 'foto-de-x-123' }] } as ConfigShow).bailarinas?.[2])
      .toEqual({ id: 'x', nombre: 'X', color: '#000', numero: 1, fotoId: 'foto-de-x-123' });
  });
});

describe('el show en el widget', () => {
  it('empieza a la hora del panel, une por número y suma', () => {
    const c = crearControlShow();
    c.aplicarConfig(cfg({ sh: 1_000_000 }));
    expect(c.obtener().publico.show?.fase.tipo).toBe('pausa');
    c.alEvento({ tipo: 'chat', usuario: 'Leo', texto: '9' });
    vi.setSystemTime(1_004_000);
    c.paso();
    c.alEvento({ tipo: 'regalo', usuario: 'Leo', giftId: '1', nombre: 'Rosa', cantidad: 5, diamantes: 1, imagen: '' });
    expect(puntos(c)).toEqual({ ana: 0, bea: 5 });
  });

  it('cada orden se aplica una sola vez y a su hora', () => {
    const c = crearControlShow();
    c.aplicarConfig(cfg({ sh: 1_000_000 }));
    vi.setSystemTime(1_005_000);
    c.aplicarConfig(cfg({ sh: 1_000_000, o: [[1_005_000, 'pausar']] }));
    expect(c.obtener().publico.show?.fase).toMatchObject({ tipo: 'ronda', pausado: true });
    vi.setSystemTime(1_050_000);
    // La misma orden otra vez (llega con cada cambio de configuración): no hace nada.
    c.aplicarConfig(cfg({ sh: 1_000_000, o: [[1_005_000, 'pausar']] }));
    c.paso();
    expect(c.obtener().publico.show?.fase).toMatchObject({ tipo: 'ronda', pausado: true, restante: 8_000 });
    c.aplicarConfig(cfg({ sh: 1_000_000, o: [[1_005_000, 'pausar'], [1_050_000, 'reanudar'], [1_050_001, 'terminarRonda']] }));
    expect(c.obtener().publico.show?.fase).toMatchObject({ tipo: 'valida', pausado: false });
  });

  it('un widget que abre tarde se pone al día: el show y sus órdenes, sin anotar lo viejo en la liga', () => {
    vi.setSystemTime(1_000_000 + 5 * 60_000);
    const c = crearControlShow();
    // La primera ronda se cerró hace más de un minuto: no se anota (ya la anotó el OBS que estaba abierto).
    c.aplicarConfig(cfg({ sh: 1_000_000, lg: 'liga-de-prueba-123', sm: 7, o: [[1_001_000, 'saltar']] }));
    const show = c.obtener().publico.show;
    expect(show?.fase.terminado).toBe(true);
    expect(anotarLiga).not.toHaveBeenCalled();
  });

  it('anota en la liga cada ronda cerrada (con su peso) y la campeona', () => {
    const c = crearControlShow();
    c.aplicarConfig(cfg({ sh: 1_000_000, lg: 'liga-de-prueba-123', sm: 7, cf: { ...CF, wv: { r: 1, f: 2, s: 3, t: 1, m: 2, p: 1 } } }));
    c.alEvento({ tipo: 'chat', usuario: 'Leo', texto: '4' });
    for (const t of [1_004_000, 1_019_000]) {
      vi.setSystemTime(t);
      c.paso();
      c.alEvento({ tipo: 'regalo', usuario: 'Leo', giftId: '1', nombre: 'Rosa', cantidad: 1, diamantes: 10, imagen: '' });
    }
    for (let t = 1_019_000; t <= 1_036_000; t += 500) {
      vi.setSystemTime(t);
      c.paso();
    }
    const llamadas = anotarLiga.mock.calls.map(([liga, widget, ronda, semana, datos]) => ({ liga, widget, ronda, semana, datos }));
    expect(llamadas).toEqual([
      { liga: 'liga-de-prueba-123', widget: 'show-1', ronda: 1_000_001, semana: 7, datos: { c: 'show', g: 0, e: [[['ana'], 10], [['bea'], 0]], p: 1, n: 'Ronda 1' } },
      { liga: 'liga-de-prueba-123', widget: 'show-1', ronda: 1_000_002, semana: 7, datos: { c: 'show', g: 0, e: [[['ana'], 10], [['bea'], 0]], p: 2, n: 'FINAL' } },
      { liga: 'liga-de-prueba-123', widget: 'show-1', ronda: 1_000_999, semana: 7, datos: { c: 'show', g: 0, e: [[['ana'], 0]], p: 3, x: 1, n: 'Campeona del show' } },
    ]);
  });

  it('guarda el show y una recarga sigue donde iba', () => {
    const c = crearControlShow();
    c.aplicarConfig(cfg({ sh: 1_000_000 }));
    c.alEvento({ tipo: 'chat', usuario: 'Leo', texto: '4' });
    vi.setSystemTime(1_004_000);
    c.paso();
    c.alEvento({ tipo: 'regalo', usuario: 'Leo', giftId: '1', nombre: 'Rosa', cantidad: 1, diamantes: 25, imagen: '' });
    vi.setSystemTime(1_007_000);
    c.paso();
    expect(localStorage.getItem('live-tools:show:show-1')).toContain('"inicio":1000000');

    const otro = crearControlShow();
    otro.aplicarConfig(cfg({ sh: 1_000_000 }));
    expect(puntos(otro)).toEqual({ ana: 25, bea: 0 });
    otro.alEvento({ tipo: 'regalo', usuario: 'Leo', giftId: '1', nombre: 'Rosa', cantidad: 1, diamantes: 5, imagen: '' });
    expect(puntos(otro)).toEqual({ ana: 30, bea: 0 });
  });

  it('manda lo que se ve por Realtime (sin flotantes) y sin show lo quita', async () => {
    const c = crearControlShow();
    c.aplicarConfig(cfg({ sh: 1_000_000 }));
    c.paso(); // pide el canal
    await Promise.resolve();
    vi.setSystemTime(1_001_500);
    c.paso();
    expect(enviados).toHaveLength(1);
    expect(enviados[0]).toMatchObject({ ahora: 1_001_500, unidos: 0, show: { id: '1000000', flotantes: [] } });
    c.aplicarConfig(cfg({ sh: 0 }));
    expect(c.obtener().publico.show).toBeNull();
  });

  it('datos para la liga: rondas sin ganadora valen 0', () => {
    const d = datosDeAnotacion({
      tipo: 'ronda', show: '500', hora: 0,
      resultado: { ronda: 3, n: 2, juego: 'ronda', final: false, enJuego: ['a', 'b'], puntos: {}, monedas: { a: 1.234, b: 2 }, regalos: {}, tapsPts: {}, taps: {}, factor: 1, ganadora: null, serie: {}, mvps: {}, wins: {}, eliminada: null, repechaje: false },
    });
    expect(d).toEqual({ ronda: 503, datos: { c: 'show', g: -1, e: [[['a'], 1.23], [['b'], 2]], p: 0, n: 'Ronda 2' } });
  });
});
