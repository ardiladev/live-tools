// Pruebas de la escena única: capas válidas, URL de cada recuadro y buzón de eventos.
import { describe, expect, it } from 'vitest';
import type { EventoLive } from '../tipos/eventos';
import { decodificar } from './configUrl';
import { BUZON_VIGENCIA_MS, capasDe, crearBuzon, direccionCapa, MINIMO_CAPA, montarCapas, type CapaEscena } from './escena';

const capa = (extra: Partial<CapaEscena> = {}): CapaEscena => ({ i: 'batalla', a: 'batalla.html', w: 'idB', x: 10, y: 20, an: 50, al: 30, ...extra });
const like = (n: number): EventoLive => ({ tipo: 'like', usuario: `u${n}`, cantidad: n, total: 0, propios: n });

describe('capasDe', () => {
  it('sin configuración no hay capas', () => {
    expect(capasDe(null)).toEqual([]);
    expect(capasDe({})).toEqual([]);
    expect(capasDe({ c: 'nada' as never })).toEqual([]);
  });

  it('ordena de la capa más baja a la más alta (estable con la misma capa)', () => {
    const capas = capasDe({ c: [capa({ i: 'a', z: 3 }), capa({ i: 'b', z: 1 }), capa({ i: 'c', z: 1 })] });
    expect(capas.map((c) => c.i)).toEqual(['b', 'c', 'a']);
  });

  it('solo acepta páginas .html de este sitio (ni la escena misma, ni otras direcciones)', () => {
    const capas = capasDe({
      c: [
        capa({ i: 'mala1', a: 'javascript:alert(1)' }),
        capa({ i: 'mala2', a: 'https://otro.sitio/x.html' }),
        capa({ i: 'mala3', a: '../x.html' }),
        capa({ i: 'mala4', a: 'escena.html' }),
        capa({ i: 'buena', a: 'hora-feliz.html' }),
      ],
    });
    expect(capas.map((c) => c.i)).toEqual(['buena']);
  });

  it('una dinámica repetida cuenta una sola vez', () => {
    expect(capasDe({ c: [capa(), capa({ x: 0 })] })).toHaveLength(1);
  });

  it('acota tamaño y posición para que quepa en el lienzo', () => {
    const [c] = capasDe({ c: [capa({ x: 90, y: -5, an: 50, al: 0.5 })] });
    expect(c).toMatchObject({ x: 50, y: 0, an: 50, al: MINIMO_CAPA });
  });

  it('la marca de oculta solo viaja si está', () => {
    const [visible, oculta] = capasDe({ c: [capa({ i: 'a' }), capa({ i: 'b', h: 1, z: 2 })] });
    expect(visible).not.toHaveProperty('h');
    expect(oculta?.h).toBe(1);
  });
});

describe('direccionCapa', () => {
  const leer = (url: string) => {
    const [ruta, hash] = url.split('#');
    const [pagina, busqueda] = (ruta || '').split('?');
    return { pagina, parametros: new URLSearchParams(busqueda), datos: decodificar<Record<string, unknown>>(String(hash).slice(2)) };
  };

  it('con identificador: usuario e identificador, en modo escena y SIN la clave de Euler', () => {
    const { pagina, parametros, datos } = leer(direccionCapa(capa(), { usuario: 'cuenta' }));
    expect(pagina).toBe('batalla.html');
    expect(parametros.get('escena')).toBe('1');
    expect(parametros.has('prueba')).toBe(false);
    expect(datos).toEqual({ u: 'cuenta', w: 'idB' });
  });

  it('sin identificador: toda la configuración; en la vista previa, también ?prueba=1', () => {
    const { parametros, datos } = leer(direccionCapa(capa({ w: undefined, cf: { t: 60, k: 'no' } }), { prueba: true }));
    expect(parametros.get('prueba')).toBe('1');
    expect(datos).toEqual({ t: 60, k: 'no' });
  });
});

describe('montarCapas', () => {
  const [a, b] = [capa({ i: 'a' }), capa({ i: 'b' })];
  it('la que se apaga queda saliendo, y si se enciende a tiempo sigue siendo la misma', () => {
    const dos = montarCapas([], [a, b]);
    expect(dos.map((m) => m.sale)).toEqual([false, false]);
    const una = montarCapas(dos, [a]);
    expect(una).toEqual([{ capa: a, sale: false }, { capa: b, sale: true }]);
    expect(montarCapas(una, [a])).toEqual(una);
    expect(montarCapas(una, [a, b])).toEqual(dos);
  });
});

describe('buzón', () => {
  it('entrega en orden lo que llegó y queda vacío', () => {
    const b = crearBuzon();
    b.guardar(like(1), 0);
    b.guardar(like(2), 10);
    expect(b.vaciar(20)).toEqual([like(1), like(2)]);
    expect(b.cantidad).toBe(0);
  });

  it('descarta lo viejo y no pasa del máximo', () => {
    const b = crearBuzon(3);
    for (let n = 1; n <= 5; n++) b.guardar(like(n), n === 1 ? 0 : BUZON_VIGENCIA_MS);
    expect(b.cantidad).toBe(3);
    expect(b.vaciar(BUZON_VIGENCIA_MS + 5)).toEqual([like(3), like(4), like(5)]);
    const viejo = crearBuzon();
    viejo.guardar(like(9), 0);
    expect(viejo.vaciar(BUZON_VIGENCIA_MS + 1)).toEqual([]);
  });
});
