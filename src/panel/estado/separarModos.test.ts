// Los modos de juego que pasaron a ser vistas propias (separarModos.ts).
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import type { EstadoPanel } from '../../tipos/panel';
import { estadoInicial } from './almacen';
import { separarModos } from './separarModos';

const con = (cambios: Partial<EstadoPanel>): EstadoPanel => ({ ...estadoInicial(), ...cambios });

describe('separarModos', () => {
  it('un juego guardado en otro modo pasa a su vista nueva con su estilo y su URL de OBS', () => {
    const antes = con({
      widgets: { boveda: { titulo: 'Mapa de aventura', pista: 'Cada regalo nos acerca al tesoro', modo: 'mapa', mapa: { porCasilla: 50 }, ronda: 1, abierta: true } },
      temasPropios: { boveda: { ca: '#ff0000' } } as unknown as EstadoPanel['temasPropios'],
      nube: { secreto: 's', ids: { boveda: 'W1', jefe: 'W2' } },
    });
    const e = produce(antes, separarModos);
    expect(e.widgets.mapa).toMatchObject({ titulo: 'Mapa de aventura', mapa: { porCasilla: 50 } });
    expect(e.widgets.mapa).not.toHaveProperty('modo');
    expect(e.temasPropios.mapa).toEqual({ ca: '#ff0000' });
    expect(e.nube.ids).toEqual({ mapa: 'W1', jefe: 'W2' });
    // La bóveda de siempre: modo clásico, títulos de fábrica, cerrada y en 0.
    expect(e.widgets.boveda).toMatchObject({ titulo: 'Bóveda dorada', pista: 'Premio secreto', abierta: false });
    expect(e.widgets.boveda).not.toHaveProperty('modo');
    expect(e.widgets.boveda?.ronda).not.toBe(1);
  });

  it('separa cada familia y deja tal cual lo que ya estaba en su modo clásico', () => {
    const antes = con({
      widgets: {
        tragamonedas: { modo: 'dado', dado: { titulo: 'Baile' } },
        activacion: { modo: 'subasta', tituloSubasta: 'Pujas' },
        jefe: { modo: 'mascota', mascota: { nombre: 'Kiki' } },
        subathon: { modo: 'bomba', titulo: 'Bomba de tiempo' },
        encuesta: { modo: 'sorteo', palabra: '!yo' },
        carrera: { titulo: 'x' },
      },
      nube: { secreto: '', ids: { subathon: 'W9' } },
    });
    const e = produce(antes, separarModos);
    expect(e.widgets.dado).toEqual({ dado: { titulo: 'Baile' } });
    expect(e.widgets.tragamonedas).toEqual({ dado: { titulo: 'Baile' } }); // lo demás se queda (no estorba)
    expect(e.widgets.subasta).toEqual({ tituloSubasta: 'Pujas' });
    expect(e.widgets.mascota).toEqual({ mascota: { nombre: 'Kiki' } });
    expect(e.widgets.bomba).toEqual({ titulo: 'Bomba de tiempo' });
    expect(e.widgets.sorteo).toEqual({ palabra: '!yo' });
    expect(e.widgets.subathon).toEqual({ titulo: 'Subathon' });
    expect(e.widgets.encuesta).toEqual({ palabra: '!yo' }); // lo demás se queda (no estorba)
    expect(e.nube.ids).toEqual({ bomba: 'W9' });
    expect(e.widgets.carrera).toEqual({ titulo: 'x' });
  });

  it('sin modos guardados no cambia nada (mismo objeto: no se vuelve a guardar)', () => {
    const antes = con({ widgets: { boveda: { titulo: 'Mi bóveda' }, jefe: {} }, nube: { secreto: '', ids: { boveda: 'W1' } } });
    expect(produce(antes, separarModos)).toBe(antes);
  });

  it('el modo clásico guardado se borra y un identificador repetido (otra pestaña) se quita del de siempre', () => {
    const antes = con({
      widgets: { encuesta: { modo: 'encuesta', pregunta: '¿?' }, trivia: {} },
      nube: { secreto: '', ids: { encuesta: 'W5', trivia: 'W5' } },
    });
    const e = produce(antes, separarModos);
    expect(e.widgets.encuesta).toEqual({ pregunta: '¿?' });
    expect(e.nube.ids).toEqual({ trivia: 'W5' });
  });
});
