// Pruebas de la voz del chat (reglasVoz.ts y la elección de voz de nucleo/voz.ts).
import { describe, expect, it } from 'vitest';
import { elegirVoz } from '../../nucleo/voz';
import { normalizarVoz, textoParaLeer } from './reglasVoz';

const leer = (texto: string, vz: Parameters<typeof normalizarVoz>[0] = {}, usuario = 'Ana') =>
  textoParaLeer({ usuario, texto }, normalizarVoz(vz));

describe('Voz del chat', () => {
  it('apagada no lee nada', () => {
    expect(normalizarVoz(undefined)).toBeNull();
    expect(textoParaLeer({ usuario: 'Ana', texto: 'hola' }, null)).toBe('');
  });

  it('dice quién escribe, sin emojis ni enlaces', () => {
    expect(leer('hola 😀 mira https://x.co/a', {}, 'Ana 💖')).toBe('Ana dice: hola mira');
    expect(leer('hola', { n: 0 })).toBe('hola');
    expect(leer('holaaaaaaa')).toBe('Ana dice: holaaa');
  });

  it('no lee números sueltos (votos), solo emojis ni vacíos', () => {
    for (const t of ['3', ' 12 ', '3️⃣', '😀😀', '¡!', '']) expect(leer(t)).toBe('');
    expect(leer('dame 1000 likes')).toBe('Ana dice: dame 1000 likes');
  });

  it('con prefijo, solo los que empiezan por él (y no lo dice)', () => {
    expect(leer('hola', { p: '!voz' })).toBe('');
    expect(leer('!VOZ hola', { p: '!voz' })).toBe('Ana dice: hola');
  });

  it('bloquea por palabra completa, sin importar tildes ni mayúsculas, también en el nombre', () => {
    expect(leer('eres un BÓBO.', { bl: ['bobo'] })).toBe('');
    expect(leer('qué verano', { bl: ['ano'] })).toBe('Ana dice: qué verano');
    expect(leer('hola', { bl: ['bobo'] }, 'el bobo')).toBe('');
  });

  it('corta los mensajes largos y acota los ajustes', () => {
    expect(leer('ab '.repeat(100), { n: 0, mx: 20 }).length).toBeLessThanOrEqual(20);
    expect(normalizarVoz({ r: 9, vo: 0, mx: 1 })).toMatchObject({ velocidad: 2, volumen: 0, maximo: 20 });
  });

  it('elige la voz pedida o una en español', () => {
    const v = (name: string, lang: string) => ({ name, lang, localService: true });
    const voces = [v('Zira', 'en-US'), v('Helena', 'es-ES'), v('Sabina', 'es-MX')];
    expect(elegirVoz(voces, 'Zira')?.name).toBe('Zira');
    expect(elegirVoz(voces, 'no está')?.name).toBe('Sabina');
    expect(elegirVoz([voces[0]!], '')).toBeUndefined();
  });
});
