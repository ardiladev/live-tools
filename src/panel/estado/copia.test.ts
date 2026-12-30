// Copia de seguridad del panel (copia.ts): ida y vuelta completa, archivos que no sirven y deshacer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoPanel } from '../../tipos/panel';
import { CLAVE, cargar, estadoInicial, obtener, usarAlmacen } from './almacen';
import { CLAVE_ANTES, crearCopia, deshacerRestauracion, leerCopia, nombreCopia, restaurarCopia, sePuedeDeshacer } from './copia';

const panel = (cambios: Partial<EstadoPanel> = {}): EstadoPanel => ({
  ...estadoInicial(),
  conexion: { usuario: 'ana', clave: 'euler_x', fuente: 'local', puente: 'ws://localhost:1' },
  widgets: { 'meta-likes': { objetivo: 700, ronda: 5 } },
  nube: { secreto: 'secreto-123456789012345', ids: { 'meta-likes': 'W1' } },
  ...cambios,
});

let datos: Map<string, string>;
beforeEach(() => {
  datos = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => { datos.set(k, v); },
    removeItem: (k: string) => { datos.delete(k); },
  });
});
afterEach(() => { vi.unstubAllGlobals(); usarAlmacen.setState(estadoInicial(), true); });

describe('copia de seguridad', () => {
  it('se restaura igual en un navegador vacío, con la clave, el secreto y los identificadores', () => {
    const { panel: leido } = leerCopia(crearCopia(panel()));
    restaurarCopia(leido, estadoInicial());
    cargar();
    expect(obtener()).toEqual(panel());
  });

  it('completa lo que falte e ignora lo que el panel no conoce', () => {
    const texto = JSON.stringify({ ...JSON.parse(crearCopia(panel())), panel: { conexion: { usuario: 'ana' }, raro: 1 } });
    expect(leerCopia(texto).panel).toEqual({ ...estadoInicial(), conexion: { usuario: 'ana', clave: '' } });
  });

  it('rechaza archivos dañados, ajenos o de una versión más nueva', () => {
    const con = (cambios: object): string => JSON.stringify({ ...JSON.parse(crearCopia(panel())), ...cambios });
    expect(() => leerCopia('{')).toThrow(/dañado/);
    expect(() => leerCopia('null')).toThrow(/no es una copia/);
    expect(() => leerCopia(JSON.stringify(panel()))).toThrow(/no es una copia/);
    expect(() => leerCopia(con({ version: 2 }))).toThrow(/más nueva/);
    expect(() => leerCopia(con({ panel: { widgets: [] } }))).toThrow(/widgets/);
    expect(() => leerCopia(con({ panel: { widgets: { jefe: null } } }))).toThrow(/widgets/);
    expect(() => leerCopia(con({ panel: { nube: { secreto: 's', ids: { jefe: 1 } } } }))).toThrow(/nube/);
  });

  it('se puede deshacer', () => {
    const antes = panel({ conexion: { usuario: 'antes', clave: 'k' } });
    datos.set(CLAVE, JSON.stringify(antes));
    expect(sePuedeDeshacer()).toBe(false);
    restaurarCopia(panel(), antes);
    expect(sePuedeDeshacer()).toBe(true);
    deshacerRestauracion();
    expect(JSON.parse(datos.get(CLAVE)!)).toEqual(antes);
    expect(sePuedeDeshacer()).toBe(false);
  });

  it('sin espacio en el navegador avisa y no cambia nada', () => {
    datos.set(CLAVE, 'lo de antes');
    vi.stubGlobal('localStorage', {
      ...localStorage,
      getItem: localStorage.getItem,
      removeItem: localStorage.removeItem,
      setItem: (k: string, v: string) => { if (k === CLAVE) throw new Error('cuota'); datos.set(k, v); },
    });
    expect(() => restaurarCopia(panel(), estadoInicial())).toThrow(/No se cambió nada/);
    expect(datos.get(CLAVE)).toBe('lo de antes');
    expect(datos.has(CLAVE_ANTES)).toBe(false);
  });

  it('el nombre del archivo dice que es privado y lleva la fecha', () => {
    expect(nombreCopia(new Date(2026, 0, 5))).toBe('live-tools-copia-PRIVADA-2026-01-05.json');
  });
});
