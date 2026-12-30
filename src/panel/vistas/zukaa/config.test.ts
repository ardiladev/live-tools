// Pruebas de Zukaa en el panel: lo que recibe el widget y las órdenes de la rotación.
import { describe, expect, it } from 'vitest';
import { bailarinaAlFrente, leerTurno } from '../../../nucleo/turnos';
import { relojDe, hayAlgoEnCurso } from '../../datos/numeros';
import { rotacionDe } from '../../datos/zukaa';
import { estadoInicial } from '../../estado/almacen';
import { configRegistro } from '../bailarinas/config';
import {
  configZukaa, empezarRotacion, ID, pasarAlFrente, POR_DEFECTO, prepararBatalla, reiniciarRotacion, terminarRotacion, terminarTurno,
  type AjustesZukaa,
} from './config';

const T = 1_798_000_000_000;
const nueva = (mas: Partial<AjustesZukaa> = {}): AjustesZukaa => ({ ...structuredClone(POR_DEFECTO), duracionTurno: 60, cambio: 10, ...mas });
const b = (id: string, activa = true) => ({ id, nombre: id.toUpperCase(), color: '#E8508A', foto: '', fotoId: '', fotoSubida: false, activa });
function panel(a: AjustesZukaa) {
  const e = estadoInicial();
  e.widgets.registro = { bailarinas: [b('ana'), b('bea'), b('caro'), b('dani', false)] };
  e.widgets[ID] = a;
  return e;
}

describe('Zukaa: configuración', () => {
  it('sin elegir, juegan todas las activas, cada una con su número', () => {
    const c = configZukaa(panel(nueva()));
    expect(c.b?.map((x) => [x.i, x.nu])).toEqual([['ana', 1], ['bea', 2], ['caro', 3]]);
    expect(c.so?.o).toEqual(['ana', 'bea', 'caro']);
  });

  it('respeta el orden elegido; empezada la rotación, su orden ya no cambia', () => {
    const a = nueva({ participantes: ['caro', 'ana'] });
    expect(configZukaa(panel(a)).so?.o).toEqual(['caro', 'ana']);
    empezarRotacion(a, ['caro', 'ana'], T);
    a.participantes = ['bea'];
    expect(configZukaa(panel(a)).so).toMatchObject({ o: ['caro', 'ana'], i: 0, ro: T, d: 60, p: 10, au: 1 });
  });
});

describe('Zukaa: órdenes', () => {
  it('empezar la rotación pausa la batalla, y la batalla pausa la rotación', () => {
    const ahora = Date.now();
    const a = nueva({ reloj: { e: 'corre', fin: ahora + 30000, r: 0 } });
    empezarRotacion(a, ['ana', 'bea'], ahora);
    expect(a.vista).toBe('solo');
    expect(a.reloj).toEqual({ e: 'pausa', fin: 0, r: 30000 });
    prepararBatalla(a);
    expect(a.vista).toBe('pk');
    expect(leerTurno(rotacionDe(a)).fase).toBe('pausa');
  });

  it('pasar al frente, terminar el turno, terminar y reiniciar', () => {
    const a = nueva();
    empezarRotacion(a, ['ana', 'bea', 'caro'], T);
    pasarAlFrente(a, 1, T + 5000);
    expect(leerTurno(rotacionDe(a), T + 5000)).toMatchObject({ fase: 'corre', turno: 1, restanteMs: 60000 });
    terminarTurno(a, T + 9000);
    expect(leerTurno(rotacionDe(a), T + 9000)).toMatchObject({ fase: 'cambio', turno: 1, restanteMs: 10000 });
    terminarRotacion(a, T + 12000);
    expect(leerTurno(rotacionDe(a), T + 12000).fase).toBe('fin');
    reiniciarRotacion(a, T + 20000);
    expect(leerTurno(rotacionDe(a), T + 20000)).toMatchObject({ fase: 'listo', turno: 0 });
    expect(a.rondaSolo).toBe(T + 20000);
  });

  it('el Registro recibe la rotación y los números no cambian mientras dura', () => {
    const a = nueva();
    expect(configRegistro(panel(a)).zk).toBeUndefined();
    empezarRotacion(a, ['bea', 'ana']);
    const e = panel(a);
    expect(bailarinaAlFrente(configRegistro(e).zk)).toBe('bea');
    expect(hayAlgoEnCurso(e)).toBe(true);
    expect(relojDe(e, 'zukaa').e).toBe('listo');
  });
});
