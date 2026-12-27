// @vitest-environment jsdom
// Los números semanales de las bailarinas (2026-12-22): su puesto en la Liga de la semana pasada.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoPanel } from '../../tipos/panel';
import { cambiar, estadoInicial, obtener, usarAlmacen } from '../estado/almacen';
import { fijarAlCerrarSemana, fijarAlIniciar, horaSorteo, numerosVigentes } from './numeros';

const T = 1_798_000_000_000;
const bailarina = (id: string, activa = true) => ({ id, nombre: id, color: '#fff', foto: '', fotoId: '', fotoSubida: false, activa });
const semana = (numero: number, ids: string[]) => ({
  numero, desde: numero, hasta: numero + 1, campeona: ids[0] ?? '', tabla: ids.map((b, i) => ({ b, n: b, v: 10 - i, m: 100, j: 3 })),
});

function preparar(ids: string[], historial: ReturnType<typeof semana>[], registro: object = {}): void {
  usarAlmacen.setState({
    ...estadoInicial(),
    widgets: { registro: { bailarinas: ids.map((id) => bailarina(id)), ...registro }, liga: { semana: 100, numero: 5, historial } },
  } as unknown as EstadoPanel, true);
}
/** Cierra la semana con esta tabla (lo que hace «Nueva semana»). */
function cerrar(ids: string[]): void {
  cambiar((e) => {
    const l = e.widgets.liga as { semana: number; historial: unknown[] };
    l.historial = [semana(l.semana, ids), ...l.historial];
    l.semana += 1;
  });
}
const activar = (id: string, si: boolean): void => cambiar((e) => {
  const b = (e.widgets.registro as { bailarinas: { id: string; activa: boolean }[] }).bailarinas.find((x) => x.id === id);
  if (b) b.activa = si;
});
const vigentes = () => numerosVigentes(obtener());

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(T); localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); });

describe('números de la semana', () => {
  it('cada una lleva su puesto de la semana pasada; las que no jugaron, a continuación', () => {
    preparar(['a', 'b', 'c', 'd'], [semana(4, ['c', 'a']), semana(3, ['d', 'b'])]);
    expect(vigentes()).toEqual({ c: 1, a: 2, b: 3, d: 4 });
  });

  it('sin semanas cerradas, el orden del registro; una semana sin rondas se salta', () => {
    preparar(['a', 'b'], []);
    expect(vigentes()).toEqual({ a: 1, b: 2 });
    preparar(['a', 'b'], [semana(4, []), semana(3, ['b', 'a'])]);
    expect(vigentes()).toEqual({ b: 1, a: 2 });
  });

  it('iniciar una ronda no los cambia, pero marca la ronda (hay que volver a escribir el número)', () => {
    preparar(['a', 'b'], [semana(4, ['b', 'a'])], { numeros: { a: 1, b: 2 }, sorteo: 7 }); // sorteo viejo, al azar
    expect(vigentes()).toEqual({ b: 1, a: 2 });
    expect(fijarAlIniciar('carrera')).toBe(true);
    expect(horaSorteo(obtener())).toBe(T);
    vi.setSystemTime(T + 1000);
    expect(fijarAlIniciar('duelo')).toBe(true);
    expect(vigentes()).toEqual({ b: 1, a: 2 });
    expect(horaSorteo(obtener())).toBe(T + 1000);
  });

  it('activar, desactivar o borrar a una no cambia a las demás', () => {
    preparar(['n', 'a', 'b', 'c'], [semana(4, ['c', 'b', 'a'])]);
    activar('n', false);
    activar('b', false);
    fijarAlIniciar('carrera');
    expect(vigentes()).toEqual({ c: 1, a: 3 });
    activar('n', true);
    expect(vigentes()).toEqual({ c: 1, a: 3, n: 4 });
    activar('b', true);
    expect(vigentes()).toEqual({ c: 1, b: 2, a: 3, n: 4 });
    cambiar((e) => { const r = e.widgets.registro as { bailarinas: { id: string }[] }; r.bailarinas = r.bailarinas.filter((x) => x.id !== 'c'); });
    expect(vigentes()).toEqual({ b: 2, a: 3, n: 4 });
  });

  it('«Nueva semana» los reparte de nuevo; con una competencia en curso, al iniciar la siguiente', () => {
    preparar(['a', 'b'], [semana(4, ['a', 'b'])]);
    fijarAlIniciar('carrera');
    cerrar(['b', 'a']);
    expect(fijarAlCerrarSemana()).toBe(true);
    expect(vigentes()).toEqual({ b: 1, a: 2 });

    cambiar((e) => { e.widgets.carrera = { reloj: { e: 'corre', fin: T + 60_000, r: 0 } }; });
    cerrar(['a', 'b']);
    expect(fijarAlCerrarSemana()).toBe(false);
    expect(vigentes()).toEqual({ b: 1, a: 2 });
    expect(fijarAlIniciar('duelo')).toBe(false); // la carrera sigue: se usan los de la pantalla
    vi.setSystemTime(T + 61_000);
    expect(fijarAlIniciar('duelo')).toBe(true);
    expect(vigentes()).toEqual({ a: 1, b: 2 });
  });
});
