// @vitest-environment jsdom
// Lo que el panel le manda al Registro sobre el Show por rondas (`sw`).
import { beforeEach, describe, expect, it } from 'vitest';
import type { EstadoPanel } from '../../../tipos/panel';
import { estadoInicial, obtener, usarAlmacen } from '../../estado/almacen';
import { configRegistro } from './config';

const bailarina = (id: string, activa = true) => ({ id, nombre: id, color: '#fff', foto: '', fotoId: '', fotoSubida: false, activa });
function preparar(ids: string[], show?: object): void {
  usarAlmacen.setState({
    ...estadoInicial(),
    widgets: { registro: { bailarinas: ids.map((id) => bailarina(id)) }, ...(show ? { show } : {}) },
  } as unknown as EstadoPanel, true);
}

beforeEach(() => localStorage.clear());

describe('registro: el Show por rondas', () => {
  it('sin usar el show (o con menos de 2 bailarinas) no va nada', () => {
    preparar(['a', 'b']);
    expect(configRegistro(obtener()).sw).toBeUndefined();
    preparar(['a'], { inicio: 5 });
    expect(configRegistro(obtener()).sw).toBeUndefined();
  });

  it('manda el inicio, las bailarinas del show y el último «borrar uniones»', () => {
    preparar(['a', 'b', 'c'], { inicio: 50, bailarinas: ['c', 'a'], ordenes: [[60, 'borrarUniones'], [70, 'pausar']] });
    expect(configRegistro(obtener()).sw).toEqual({ sh: 50, b: ['c', 'a'], bu: 60 });
  });
});
