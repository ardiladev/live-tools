// Pruebas de Zukaa: batalla PK, rotación en solitario, votos y clasificación.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leerReloj } from '../../nucleo/reloj';
import { empezarTurno, leerTurno } from '../../nucleo/turnos';
import type { EventoChat, EventoRegalo } from '../../tipos/eventos';
import type { ConfigZukaa } from './config';
import { anchosDe, crearMotorZukaa, tablaDe, vistaAhora } from './motor';

const T = 1_798_000_000_000;
const chat = (usuario: string, texto: string): EventoChat => ({ tipo: 'chat', usuario, uid: usuario, texto });
const regalo = (usuario: string, cantidad = 1, diamantes = 1, giftId = '7'): EventoRegalo =>
  ({ tipo: 'regalo', usuario, uid: usuario, giftId, nombre: '', cantidad, diamantes, imagen: '' });

const B = [{ i: 'ana', n: 'Ana', nu: 1 }, { i: 'bea', n: 'Bea', nu: 2 }, { i: 'caro', n: 'Caro', nu: 3 }];
const pk = (mas: Partial<ConfigZukaa> = {}): ConfigZukaa =>
  ({ w: 'zukaa-prueba', b: B, vi: 'pk', s: 0, ro: 1, no: 1, t: { e: 'corre', d: 60, fin: T + 60000, r: 0 }, pr: { 50: 30 }, ...mas });
const solo = (mas: Partial<ConfigZukaa> = {}): ConfigZukaa =>
  pk({ vi: 'solo', t: { e: 'listo', d: 60 }, so: { o: ['bea', 'ana'], d: 60, p: 10, au: 1, ro: 1, ...empezarTurno(0, 60, T) }, pv: 5, ...mas });

function crear(cfg: ConfigZukaa) {
  const motor = crearMotorZukaa({ prueba: false });
  motor.aplicarConfig(cfg);
  const tic = () => { const e = motor.obtener(); motor.alPintarReloj(leerReloj(e.reloj), leerTurno(e.rotacion)); };
  return { motor, tic };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T);
  const datos = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v); } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('Zukaa: batalla PK', () => {
  it('suma a la bailarina cuyo número escribió cada quien, entre tres', () => {
    const { motor } = crear(pk());
    motor.alEvento(regalo('Leo', 5));                  // no ha escrito ningún número
    motor.alEvento(chat('Leo', '3'));
    motor.alEvento(chat('Mia', '1'));
    motor.alEvento(regalo('Leo', 5));
    motor.alEvento(regalo('Mia', 2, 0, '50'));         // sin precio de TikTok: el del Buscador
    motor.alEvento(chat('Leo', '2'));                  // se cambia; lo sumado se queda
    motor.alEvento(regalo('Leo', 1));
    expect(motor.obtener().puntos).toEqual({ caro: 5, ana: 60, bea: 1 });
    expect(motor.obtener().lider).toEqual({ n: 2, id: 'ana' });
  });

  it('con el reloj detenido no suma; en la gracia sí; y la victoria se cuenta una sola vez', () => {
    const { motor, tic } = crear(pk());
    motor.alEvento(chat('Leo', '1'));
    vi.setSystemTime(T + 62000);
    motor.alEvento(regalo('Leo', 9));
    tic();
    expect(motor.obtener().noche.ana?.victorias).toBe(0);
    vi.setSystemTime(T + 64000);
    motor.alEvento(regalo('Leo', 100));
    tic(); tic();
    expect(motor.obtener().noche.ana).toEqual({ pk: 9, solo: 0, votos: 0, victorias: 1 });
    // Recarga de OBS: conserva todo y no la vuelve a contar.
    const otra = crear(pk());
    otra.tic();
    expect(otra.motor.obtener().noche.ana).toEqual({ pk: 9, solo: 0, votos: 0, victorias: 1 });
  });

  it('una ronda nueva pone la batalla en 0 y conserva la clasificación; una noche nueva la borra', () => {
    const { motor } = crear(pk());
    motor.alEvento(chat('Leo', '1'));
    motor.alEvento(regalo('Leo', 9));
    motor.aplicarConfig(pk({ ro: 2 }));
    motor.alEvento(regalo('Leo', 9));                  // hay que volver a escribir el número
    expect(motor.obtener().puntos).toEqual({});
    expect(motor.obtener().noche.ana?.pk).toBe(9);
    expect(motor.obtener().fans).toEqual([{ nombre: 'Leo', foto: '', monedas: 9 }]);
    motor.aplicarConfig(pk({ ro: 2, no: 2 }));
    expect(motor.obtener().noche).toEqual({});
    expect(motor.obtener().fans).toEqual([]);
  });
});

describe('Zukaa: rotación en solitario', () => {
  it('todo es para la que está al frente, sin unirse, y pasa sola a la siguiente', () => {
    const { motor } = crear(solo());
    motor.alEvento(regalo('Leo', 10));
    vi.setSystemTime(T + 65000);                       // cambio: la ovación sigue siendo de Bea
    motor.alEvento(regalo('Leo', 1));
    vi.setSystemTime(T + 75000);
    motor.alEvento(regalo('Mia', 3));
    expect(motor.obtener().turnos).toEqual({ bea: { puntos: 11, votos: 0 }, ana: { puntos: 3, votos: 0 } });
    expect(motor.obtener().puntos).toEqual({});
  });

  it('un voto por persona y turno: con su número o con «voto»', () => {
    const { motor } = crear(solo());
    motor.alEvento(chat('Leo', '2'));
    motor.alEvento(chat('Leo', 'voto'));               // ya votó
    motor.alEvento(chat('Mia', '¡Voto! 💖'));
    motor.alEvento(chat('Noa', '1'));                  // el número de otra no es un voto
    expect(motor.obtener().turnos.bea).toEqual({ puntos: 10, votos: 2 });
    const { motor: recargado } = crear(solo());
    recargado.alEvento(chat('Leo', '2'));
    expect(recargado.obtener().turnos.bea?.votos).toBe(2);
    vi.setSystemTime(T + 75000);
    recargado.alEvento(chat('Leo', '1'));              // turno de Ana: vuelve a votar
    expect(recargado.obtener().turnos.ana?.votos).toBe(1);
  });

  it('los likes sueltos también le suman (regalos + tap tap)', () => {
    const { motor } = crear(solo({ fu: 'mixto', lx: 100 }));
    for (let i = 0; i < 3; i++) motor.alEvento({ tipo: 'like', usuario: 'Leo', cantidad: 50, total: 0, propios: 50 });
    expect(motor.obtener().turnos.bea?.puntos).toBe(1);
  });
});

describe('Zukaa: clasificación', () => {
  it('ordena por puntos y luego por batallas ganadas; iguales comparten puesto', () => {
    const t = (pkP: number, soloP: number, victorias: number) => ({ pk: pkP, solo: soloP, votos: 0, victorias });
    const filas = tablaDe([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], { a: t(5, 5, 0), b: t(10, 0, 1), c: t(0, 40, 0) });
    expect(filas.map((f) => [f.id, f.total, f.puesto])).toEqual([['c', 40, 1], ['b', 10, 2], ['a', 10, 3], ['d', 0, 4]]);
  });

  it('la barra siempre suma 100 y nadie desaparece', () => {
    const anchos = anchosDe([0, 1000, 0, 0, 0, 0, 0, 1]);
    expect(anchos.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(Math.min(...anchos)).toBeGreaterThan(6);
    expect(anchosDe([0, 0])).toEqual([50, 50]);
  });

  it('al terminar pasa sola a la clasificación, si está activado', () => {
    const { motor } = crear(pk());
    const ver = (seg: number) => {
      const e = motor.obtener();
      const ahora = T + seg * 1000;
      return vistaAhora(e, leerReloj(e.reloj, ahora), leerTurno(e.rotacion, ahora), ahora);
    };
    expect([30, 65, 73].map(ver)).toEqual(['pk', 'pk', 'tabla']);
    motor.aplicarConfig(pk({ at: 0 }));
    expect(ver(73)).toBe('pk');
    motor.aplicarConfig(solo());
    expect([30, 131, 140].map(ver)).toEqual(['solo', 'solo', 'tabla']);
  });
});
