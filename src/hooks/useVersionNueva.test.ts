// @vitest-environment jsdom
// Pruebas de hayVersionNueva: compara el script principal publicado con el que está corriendo.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hayVersionNueva } from './useVersionNueva';

const pagina = (src: string) => `<!doctype html><html><head><script type="module" crossorigin src="${src}"></script></head><body></body></html>`;

function cargar(src: string, publicado: string | null) {
  document.head.innerHTML = `<script type="module" crossorigin src="${src}"></script>`;
  vi.stubGlobal('fetch', vi.fn(async () => (publicado === null ? Promise.reject(new Error('sin red')) : new Response(pagina(publicado)))));
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('hayVersionNueva', () => {
  it('avisa si el build publicado trae otro script', async () => {
    cargar('./assets/index-AAA.js', './assets/index-BBB.js');
    expect(await hayVersionNueva()).toBe(true);
  });
  it('no avisa con el mismo script, sin red o en desarrollo', async () => {
    cargar('./assets/index-AAA.js', './assets/index-AAA.js');
    expect(await hayVersionNueva()).toBe(false);
    cargar('./assets/index-AAA.js', null);
    expect(await hayVersionNueva()).toBe(false);
    cargar('/src/panel/main.tsx', './assets/index-BBB.js');
    expect(await hayVersionNueva()).toBe(false);
  });
});
