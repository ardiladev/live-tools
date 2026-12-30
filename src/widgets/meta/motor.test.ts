// Pruebas de la Meta: el confeti (cf, cd) y el progreso guardado que sobrevive a una recarga.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoLive } from '../../tipos/eventos';
import { piezasConfeti } from './Confeti';
import type { ConfigMeta } from './config';
import { crearMotorMeta, PAUSA_CELEBRACION_MS, SEGUNDOS_CONFETI, segundosConfeti } from './motor';

const like = (cantidad: number): EventoLive => ({ tipo: 'like', usuario: 'Ana', cantidad, total: 0, propios: cantidad });

// aplicarConfig fija el color en <html>; en Node no hay document, así que se simula lo mínimo.
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('document', { documentElement: { style: { setProperty() {}, removeProperty() {} } } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('confeti de la meta', () => {
  it('sin la clave cf queda apagado (como antes)', () => {
    const motor = crearMotorMeta();
    motor.aplicarConfig({ t: 'likes', o: 100, s: 0 });
    expect(motor.obtener().confeti).toBe(false);
  });

  it('con cf = 1 queda encendido y la celebración se cuenta al cruzar la meta', () => {
    const motor = crearMotorMeta();
    motor.aplicarConfig({ t: 'likes', o: 100, s: 0, cf: 1 });
    motor.alEvento(like(90));
    expect(motor.obtener().celebraciones).toBe(0);
    motor.alEvento(like(20));
    expect(motor.obtener()).toMatchObject({ confeti: true, celebraciones: 1 });
  });

  it('se puede apagar en vivo', () => {
    const motor = crearMotorMeta();
    motor.aplicarConfig({ t: 'likes', o: 100, s: 0, cf: 1 });
    motor.aplicarConfig({ t: 'likes', o: 100, s: 0 });
    expect(motor.obtener().confeti).toBe(false);
  });

  it('cd: segundos que sigue saliendo (0 = mientras la meta esté llena; sin clave = 5)', () => {
    expect(segundosConfeti(undefined)).toBe(SEGUNDOS_CONFETI);
    expect(segundosConfeti(10)).toBe(10);
    expect(segundosConfeti(0)).toBe(0);
    expect(segundosConfeti('20')).toBe(20);
    expect(segundosConfeti(9999)).toBe(300);
    expect(segundosConfeti(-3)).toBe(SEGUNDOS_CONFETI);
    expect(segundosConfeti('nada')).toBe(SEGUNDOS_CONFETI);
    const motor = crearMotorMeta();
    motor.aplicarConfig({ t: 'likes', o: 100, s: 0, cf: 1, cd: 0 });
    expect(motor.obtener().segundosConfeti).toBe(0);
  });

  it('las piezas salen hacia arriba y son las mismas con la misma semilla', () => {
    const piezas = piezasConfeti(3);
    expect(piezas).toEqual(piezasConfeti(3));
    expect(piezas).not.toEqual(piezasConfeti(4));
    for (const p of piezas) {
      expect(p.alto).toBeLessThan(0);
      expect(p.caida).toBeGreaterThan(0);
      expect(Math.abs(p.dx)).toBeLessThanOrEqual(40);
    }
  });
});

describe('el progreso sobrevive a una recarga de OBS', () => {
  const datos = new Map<string, string>();
  beforeEach(() => {
    datos.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => { datos.set(k, v); },
      removeItem: (k: string) => { datos.delete(k); },
    });
  });
  /** Abre la fuente (motor nuevo, como tras recargar) con esa configuración. */
  const abrir = (cfg: ConfigMeta) => {
    const motor = crearMotorMeta();
    motor.aplicarConfig(cfg);
    return motor;
  };
  const cfg = { t: 'likes', o: 100, s: 0, al: 'duplicar', w: 'W1' };

  it('sigue con el conteo y la meta duplicada', () => {
    const motor = abrir(cfg);
    motor.alEvento(like(130));
    vi.advanceTimersByTime(PAUSA_CELEBRACION_MS);
    motor.alEvento(like(20));
    expect(abrir(cfg).obtener()).toMatchObject({ actual: 150, objetivo: 200, celebraciones: 0 });
  });

  it('con la barra llena a medio celebrar, aplica después la acción que faltaba (una sola vez)', () => {
    abrir(cfg).alEvento(like(100));
    vi.clearAllTimers(); // la página se cerró
    const motor = abrir(cfg);
    expect(motor.obtener()).toMatchObject({ actual: 100, objetivo: 100 });
    vi.advanceTimersByTime(PAUSA_CELEBRACION_MS);
    expect(motor.obtener().objetivo).toBe(200);
    const otra = abrir(cfg);
    vi.advanceTimersByTime(PAUSA_CELEBRACION_MS * 2);
    expect(otra.obtener().objetivo).toBe(200);
  });

  it('«Empezar de cero» (ro nueva) vuelve a 0 y a la meta del panel, en vivo o con OBS cerrado', () => {
    const motor = abrir(cfg);
    motor.alEvento(like(130));
    motor.aplicarConfig({ ...cfg, ro: 7 });
    vi.advanceTimersByTime(PAUSA_CELEBRACION_MS); // la celebración pendiente ya no duplica
    expect(motor.obtener()).toMatchObject({ actual: 0, objetivo: 100 });
    motor.alEvento(like(10));
    expect(abrir({ ...cfg, ro: 7 }).obtener().actual).toBe(10);
    expect(abrir({ ...cfg, ro: 8 }).obtener().actual).toBe(0);
  });

  it('si la meta cambió en el panel con OBS cerrado, manda la nueva y el conteo sigue', () => {
    abrir(cfg).alEvento(like(40));
    expect(abrir({ ...cfg, o: 500 }).obtener()).toMatchObject({ actual: 40, objetivo: 500 });
  });

  it('cada fuente guarda lo suyo, también las que no tienen `w`', () => {
    abrir({ ...cfg, w: undefined }).alEvento(like(40));
    expect(abrir({ ...cfg, w: undefined, t: 'shares' }).obtener().actual).toBe(0);
    expect(abrir({ ...cfg, w: undefined }).obtener().actual).toBe(40);
    expect(abrir({ ...cfg, w: 'W2' }).obtener().actual).toBe(0);
  });

  it('la configuración vacía de antes de que responda Supabase no borra lo guardado', () => {
    abrir({ ...cfg, t: 'shares' }).alEvento({ tipo: 'share', usuario: 'Ana' });
    const motor = abrir({ w: 'W1' });
    motor.aplicarConfig({ ...cfg, t: 'shares' });
    expect(motor.obtener()).toMatchObject({ tipo: 'shares', actual: 1 });
  });
});
