// La cuenta: unir cambios de dos ordenadores (fusionar.ts) y qué sale de este navegador (cuenta.ts).
import { describe, expect, it } from 'vitest';
import type { EstadoPanel } from '../../tipos/panel';
import { estadoInicial } from './almacen';
import { desdeCuenta, paraCuenta, tieneDatos } from './cuenta';
import { fusionar, iguales } from './fusionar';

describe('fusionar', () => {
  const base = { widgets: { meta: { objetivo: 1 }, jefe: { vida: 5 } }, lista: [1], usuario: 'ana' };

  it('junta lo que cambió cada ordenador, clave por clave', () => {
    const local = { ...base, widgets: { ...base.widgets, meta: { objetivo: 2 } } };
    const remoto = { ...base, widgets: { ...base.widgets, jefe: { vida: 9 }, ruleta: {} }, usuario: 'bea' };
    expect(fusionar(base, local, remoto)).toEqual({
      widgets: { meta: { objetivo: 2 }, jefe: { vida: 9 }, ruleta: {} }, lista: [1], usuario: 'bea',
    });
  });

  it('si los dos cambiaron lo mismo gana este; lo borrado sigue borrado', () => {
    const local = { ...base, lista: [1, 2], widgets: { meta: { objetivo: 1 } } };
    const remoto = { ...base, lista: [3], usuario: 'bea' };
    expect(fusionar(base, local, remoto)).toEqual({ widgets: { meta: { objetivo: 1 } }, lista: [1, 2], usuario: 'bea' });
    expect(fusionar(base, { ...base, usuario: 'x' }, { ...base, widgets: { meta: { objetivo: 1 } } }))
      .toEqual({ ...base, usuario: 'x', widgets: { meta: { objetivo: 1 } } });
  });

  it('iguales no mira el orden de las claves, pero sí el de las listas', () => {
    expect(iguales({ a: 1, b: { c: [1, 2], d: undefined } }, { b: { c: [1, 2] }, a: 1 })).toBe(true);
    expect(iguales([1, 2], [2, 1])).toBe(false);
    expect(iguales({ a: null }, {})).toBe(false);
    expect(iguales({}, [])).toBe(false);
  });
});

describe('lo que va a la cuenta', () => {
  const panel: EstadoPanel = {
    ...estadoInicial(),
    conexion: { usuario: 'ana', clave: 'CLAVE-DE-EULER' },
    widgets: { registro: { bailarinas: [
      { id: '1', nombre: 'Bea', foto: 'data:subida', fotoId: 'foto-1', fotoSubida: true },
      { id: '2', nombre: 'Caro', foto: 'data:pendiente', fotoId: 'foto-2', fotoSubida: false },
    ] } },
    nube: { secreto: 's', ids: { registro: 'W' } },
  };

  it('nunca lleva la clave de Euler, y las fotos subidas solo con su id', () => {
    const datos = paraCuenta(panel);
    expect(JSON.stringify(datos)).not.toMatch(/CLAVE-DE-EULER|data:subida/);
    expect(JSON.stringify(datos)).toContain('data:pendiente');
    expect(panel.conexion.clave).toBe('CLAVE-DE-EULER'); // no toca el panel
  });

  it('ida y vuelta: igual, con la clave de este navegador y las fotos', () => {
    expect(desdeCuenta(paraCuenta(panel), 'CLAVE-DE-EULER', { 'foto-1': 'data:subida' })).toEqual(panel);
  });

  it('un panel recién abierto no cuenta como «con datos»', () => {
    expect(tieneDatos({ ...estadoInicial(), widgets: { ruleta: {} }, nube: { secreto: 's', ids: { ruleta: 'W' } } })).toBe(false);
    expect(tieneDatos(panel)).toBe(true);
  });
});
