// Pruebas del programa del show (port de aurea-tools, packages/core/test/programa.test.ts).
import { describe, expect, it } from 'vitest';
import { CONFIG_INICIAL } from './motor';
import { crearFases, crearPrograma, faseActual, inicioDeFase, irAFase, pausar, proximaFase, reanudar, saltarFase } from './programa';
import type { Config } from './tipos';

const cfg = (c: Partial<Config> = {}): Config => ({
  ...CONFIG_INICIAL,
  dur: { pausa: 10, prep: 5, ronda: 60, valida: 5, mvp: 8, podio: 20, remontada: 90 },
  ...c,
});

describe('programa del show', () => {
  it('arma pausa, prepárate, ronda, validación y MVP por ronda, y un podio al final', () => {
    const fases = crearFases(cfg({ rondas: 3 }), 5);
    expect(fases.map((f) => f.tipo).join(',')).toBe(
      'pausa,prep,ronda,valida,mvp,pausa,prep,ronda,valida,mvp,pausa,prep,ronda,valida,mvp,podio',
    );
    expect(fases.filter((f) => f.final && f.tipo !== 'podio').every((f) => f.n === 3)).toBe(true);
    expect(crearFases(cfg({ rondas: 2, mvp: false }), 5).some((f) => f.tipo === 'mvp')).toBe(false);
  });

  it('pone la ronda de taps antes de la FINAL', () => {
    const fases = crearFases(cfg({ rondas: 3, mvp: false, tapsRonda: { activa: true, s: 30, pr: 2 } }), 5);
    const juegos = fases.map((f) => `${f.juego}:${f.tipo}`);
    const taps = juegos.indexOf('taps:taps');
    const final = fases.findIndex((f) => f.tipo === 'ronda' && f.final);
    expect(taps).toBeGreaterThan(0);
    expect(taps).toBeLessThan(final);
    expect(fases.filter((f) => f.juego === 'ronda' && f.tipo === 'ronda').map((f) => f.n)).toEqual([1, 2, 3]);
  });

  it('en eliminación juega rondas hasta que quedan dos y cierra con la remontada', () => {
    const fases = crearFases(cfg({ formato: 'elim', mvp: false }), 5);
    expect(fases.filter((f) => f.tipo === 'ronda').length).toBe(4);
    expect(fases.filter((f) => f.juego === 'remontada').map((f) => f.tipo)).toEqual(['pausa', 'prep', 'remontada', 'valida', 'confirma', 'resultado']);
    expect(fases[fases.length - 1]?.tipo).toBe('podio');
  });

  it('calcula la fase por la hora, así una recarga vuelve al mismo punto', () => {
    const p = crearPrograma(cfg({ rondas: 2 }), 5, 1000);
    expect(faseActual(p, 1000).fase.tipo).toBe('pausa');
    expect(faseActual(p, 1000 + 10_000).fase.tipo).toBe('prep');
    const r = faseActual(p, 1000 + 15_000 + 30_000);
    expect(r.fase.tipo).toBe('ronda');
    expect(r.restante).toBe(30_000);
    expect(r.transcurrido).toBe(30_000);
    expect(inicioDeFase(p, r.indice)).toBe(1000 + 15_000);
    const fin = faseActual(p, 1000 + 1_000_000);
    expect(fin.terminado).toBe(true);
    expect(fin.fase.tipo).toBe('podio');
  });

  it('la pausa detiene el reloj y al reanudar se corre el inicio', () => {
    let p = crearPrograma(cfg({ rondas: 1 }), 5, 0);
    p = pausar(p, 12_000);
    expect(faseActual(p, 50_000).fase.tipo).toBe('prep');
    expect(faseActual(p, 50_000).restante).toBe(3_000);
    p = reanudar(p, 50_000);
    expect(p.ini).toBe(38_000);
    expect(faseActual(p, 50_000).restante).toBe(3_000);
  });

  it('saltar termina la fase actual e ir a fase lleva al inicio de otra', () => {
    let p = crearPrograma(cfg({ rondas: 2 }), 5, 0);
    p = saltarFase(p, 4_000);
    expect(faseActual(p, 4_000).fase.tipo).toBe('prep');
    expect(faseActual(p, 4_000).transcurrido).toBe(0);
    const i = proximaFase(p, faseActual(p, 4_000).indice, 'valida');
    p = irAFase(p, 4_000, i);
    const fa = faseActual(p, 4_000);
    expect(fa.fase.tipo).toBe('valida');
    expect(fa.indice).toBe(i);
    expect(fa.transcurrido).toBe(0);
  });
});
