// El repertorio de animaciones del MVP: al azar, sin repetir y estable al recargar.
import { describe, expect, it } from 'vitest';
import { ANIMACIONES_MVP, animacionFija, animacionMvp, CHOQUE_S, esHistoria, respaldoCss, segunDuracion } from './repertorio';

const N = ANIMACIONES_MVP.length;
const shows = Array.from({ length: 200 }, (_, i) => String(1_760_000_000_000 + i * 61_000));

describe('animaciones del MVP', () => {
  it('salen todas antes de repetir y nunca dos seguidas iguales', () => {
    for (const s of shows) {
      const v = Array.from({ length: N * 3 }, (_, i) => animacionMvp(s, i + 1));
      for (let k = 0; k < 3; k++) expect(new Set(v.slice(k * N, (k + 1) * N)).size).toBe(N);
      for (let i = 1; i < v.length; i++) expect(v[i]).not.toBe(v[i - 1]);
    }
  });

  it('la misma ronda da la misma; la primera cambia de un show a otro', () => {
    expect(animacionMvp(shows[0]!, 2)).toBe(animacionMvp(shows[0]!, 2));
    expect(new Set(shows.map((s) => animacionMvp(s, 1))).size).toBe(N);
  });

  it('?mvp= fija una animación; si no existe, se ignora', () => {
    expect(animacionFija('?mvp=carta')).toBe('carta');
    expect(animacionFija('?mvp=nada')).toBeNull();
    expect(animacionFija('')).toBeNull();
  });

  it('sin 3D, las historias salen con una de las de CSS y las cortas quedan igual', () => {
    for (const a of ANIMACIONES_MVP) {
      const r = respaldoCss(a);
      expect(esHistoria(r)).toBe(false);
      if (!esHistoria(a)) expect(r).toBe(a);
    }
  });

  it('con la fase corta no salen historias', () => {
    expect(ANIMACIONES_MVP.some((a) => esHistoria(segunDuracion(a, 6)))).toBe(false);
    expect(segunDuracion('volcan', 8)).toBe('volcan');
  });

  it('la medalla llega con tiempo de leer el nombre y contar los puntos', () => {
    // 7 s de revelación con la fase de 10 s; los puntos terminan de subir 2,05 s después del choque.
    for (const a of ANIMACIONES_MVP) expect(CHOQUE_S[a] + 2.05).toBeLessThan(5);
  });
});
