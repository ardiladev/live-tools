// Pruebas de las Acciones: qué regla dispara cada evento, el descanso, la fila y los retos.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoLive } from '../../tipos/eventos';
import type { ReglaConfig } from './config';
import { crearMotorAcciones, PAUSA_ENTRE_ACCIONES_MS } from './motor';
import { completarTexto, normalizarReglas, reglasPara } from './reglas';

const regalo = (giftId: string, cantidad = 1, nombre = ''): EventoLive =>
  ({ tipo: 'regalo', usuario: 'Ana', giftId, nombre, cantidad, diamantes: 1, imagen: '' });
const chat = (texto: string): EventoLive => ({ tipo: 'chat', usuario: 'Ana', texto });
const ids = (rg: ReglaConfig[], evento: EventoLive): string[] => reglasPara(normalizarReglas(rg), evento).map((r) => r.id);

describe('reglasPara', () => {
  it('regalo: por id y con la cantidad mínima', () => {
    const rg: ReglaConfig[] = [{ i: 'a', t: 'r', g: '5655', x: 'hola' }, { i: 'b', t: 'r', g: '5655', n: 10, x: 'combo' }];
    expect(ids(rg, regalo('5655'))).toEqual(['a']);
    expect(ids(rg, regalo('5655', 10))).toEqual(['a', 'b']);
    expect(ids(rg, regalo('1'))).toEqual([]);
  });

  it('regalo: por nombre solo si ninguna regla tiene ese id', () => {
    const rg: ReglaConfig[] = [{ i: 'a', t: 'r', g: '1', gn: 'Rose', x: 'x' }, { i: 'b', t: 'r', g: '2', gn: 'Rose', x: 'x' }];
    expect(ids(rg, regalo('2', 1, 'Rose'))).toEqual(['b']);
    expect(ids(rg, regalo('9', 1, 'rose'))).toEqual(['a', 'b']);
  });

  it('comando: palabra completa al comienzo, sin mayúsculas ni tildes', () => {
    const rg: ReglaConfig[] = [{ i: 'c', t: 'c', c: '!Canción', x: 'x' }];
    expect(ids(rg, chat('!cancion ya'))).toEqual(['c']);
    expect(ids(rg, chat('  !CANCIÓN '))).toEqual(['c']);
    expect(ids(rg, chat('!canciones'))).toEqual([]);
    expect(ids(rg, chat('pon !cancion'))).toEqual([]);
  });

  it('descarta reglas sin disparador, sin acciones o con una imagen que no es http(s)', () => {
    expect(normalizarReglas([{ t: 'c', x: 'x' }, { t: 'c', c: '!a' }, { t: 'c', c: '!a', im: 'javascript:alert(1)' }])).toEqual([]);
  });
});

it('completarTexto pone usuario, regalo y cantidad', () => {
  expect(completarTexto('{usuario}: {cantidad} {regalo}', regalo('1', 3, 'Rose'))).toBe('Ana: 3 Rose');
});

describe('motor', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('muestra las acciones de una en una', async () => {
    const motor = crearMotorAcciones({ sinDescanso: false });
    motor.aplicarConfig({ rg: [{ i: 'a', t: 'r', g: '1', x: 'uno {usuario}', d: 2 }, { i: 'b', t: 'c', c: '!dos', x: 'dos', d: 2 }] });
    motor.alEvento(regalo('1'));
    motor.alEvento(chat('!dos'));
    expect(motor.obtener().actual?.texto).toBe('uno Ana');
    await vi.advanceTimersByTimeAsync(2000);
    expect(motor.obtener().actual).toBeNull();
    await vi.advanceTimersByTimeAsync(PAUSA_ENTRE_ACCIONES_MS);
    expect(motor.obtener().actual?.texto).toBe('dos');
    await vi.advanceTimersByTimeAsync(2000);
    expect(motor.obtener().actual).toBeNull();
  });

  it('respeta el descanso de cada regla y manda el reto a la cola', () => {
    const alReto = vi.fn(async () => {});
    const motor = crearMotorAcciones({ sinDescanso: false, alReto });
    motor.aplicarConfig({ rc: 'cola', rg: [{ i: 'a', t: 'c', c: '!reto', rt: 'Baila para {usuario}', e: 10 }] });
    motor.alEvento(chat('!reto'));
    motor.alEvento(chat('!reto'));
    expect(alReto).toHaveBeenCalledTimes(1);
    expect(alReto).toHaveBeenCalledWith('cola', expect.objectContaining({ texto: 'Baila para Ana', usuario: 'Ana', cantidad: 1 }));
    vi.advanceTimersByTime(10000);
    motor.alEvento(chat('!reto'));
    expect(alReto).toHaveBeenCalledTimes(2);
  });
});
