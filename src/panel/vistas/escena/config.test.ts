// @vitest-environment jsdom
// Pruebas de los ajustes de la escena única: encender, apagar (recuerda la caja), capas y la
// configuración que recibe escena.html. Supabase nunca se toca (fetch simulado).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cambiar, obtener, usarAlmacen, estadoInicial } from '../../estado/almacen';
import '../batalla/config';
import '../metas/config';
import { ajustesEscena, apagar, cambiarCapa, configEscena, encender, fijarCaja, ocultar } from './config';

beforeEach(() => {
  globalThis.fetch = vi.fn(async () => new Response('null', { status: 200 })) as typeof fetch;
  usarAlmacen.setState(estadoInicial(), true);
  cambiar((e) => { e.nube.secreto = 'secreto'; });
});

const capa = (id: string) => ajustesEscena(obtener()).capas[id];

describe('escena única', () => {
  it('encender crea su identificador, su caja y la pone encima', () => {
    encender('batalla');
    encender('meta-likes');
    expect(obtener().nube.ids.batalla).toBeTruthy();
    expect(capa('batalla')).toMatchObject({ activa: true, oculta: false, z: 1 });
    expect(capa('meta-likes')?.z).toBe(2);
    const { c } = configEscena(obtener());
    expect(c?.map((x) => [x.i, x.a, x.w])).toEqual([
      ['batalla', 'batalla.html', obtener().nube.ids.batalla],
      ['meta-likes', 'meta.html', obtener().nube.ids['meta-likes']],
    ]);
  });

  it('apagar la saca de la escena pero recuerda dónde estaba', () => {
    encender('batalla');
    fijarCaja('batalla', { x: 5, y: 60, an: 70, al: 15 });
    apagar('batalla');
    expect(configEscena(obtener()).c).toEqual([]);
    encender('batalla');
    expect(capa('batalla')).toMatchObject({ activa: true, x: 5, y: 60, an: 70, al: 15 });
  });

  it('oculta: sigue en la escena con la marca h', () => {
    encender('batalla');
    ocultar('batalla', true);
    expect(configEscena(obtener()).c?.[0]?.h).toBe(1);
  });

  it('cambiar de capa renumera 1, 2, 3', () => {
    for (const id of ['batalla', 'meta-likes', 'meta-monedas']) encender(id);
    cambiarCapa('meta-monedas', 'fondo');
    expect(configEscena(obtener()).c?.map((x) => [x.i, x.z])).toEqual([['meta-monedas', 1], ['batalla', 2], ['meta-likes', 3]]);
    cambiarCapa('meta-monedas', 'arriba');
    expect(configEscena(obtener()).c?.map((x) => x.i)).toEqual(['batalla', 'meta-monedas', 'meta-likes']);
  });

  it('una caja provisional (mientras se arrastra) cambia solo esa dinámica', () => {
    encender('batalla');
    const c = configEscena(obtener(), { batalla: { x: 1, y: 2, an: 30, al: 10 } }).c?.[0];
    expect(c).toMatchObject({ x: 1, y: 2, an: 30, al: 10 });
  });

  it('ignora ids que no son dinámicas de la escena', () => {
    cambiar((e) => { e.widgets.escena = { lienzo: 'vertical', capas: { inventada: { x: 0, y: 0, an: 10, al: 10, activa: true, oculta: false, z: 1 } } }; });
    expect(configEscena(obtener()).c).toEqual([]);
  });
});
