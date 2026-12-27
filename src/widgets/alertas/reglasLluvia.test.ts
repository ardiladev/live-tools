// Pruebas de la lluvia de regalos (reglasLluvia.ts).
import { describe, expect, it } from 'vitest';
import type { EventoRegalo } from '../../tipos/eventos';
import { crearDetectorLluvia, normalizarLluvia, piezasLluvia } from './reglasLluvia';

const regalo = (usuario: string, giftId: string, diamantes = 1, cantidad = 1): EventoRegalo => ({
  tipo: 'regalo', usuario, giftId, nombre: 'Regalo', cantidad, diamantes, imagen: '',
});

describe('Lluvia de regalos', () => {
  const ajustes = normalizarLluvia({ m: 100, b: [{ g: '5655', c: '#E8508A', n: 'Ana' }] });

  it('cae desde el mínimo, del color de la bailarina que activó quien regala', () => {
    const d = crearDetectorLluvia();
    expect(d.alRegalo(regalo('Luis', '7', 50), ajustes, {})).toBeNull();
    expect(d.alRegalo(regalo('Luis', '5655', 1), ajustes, {})).toBeNull();
    expect(d.alRegalo(regalo('Luis', '7', 0, 2), ajustes, { 7: 60 })).toMatchObject({ monedas: 120, bailarina: 'Ana', color: '#E8508A' });
    expect(d.alRegalo(regalo('Sofi', '7', 200), ajustes, {})).toMatchObject({ bailarina: '', color: '#D4AF37' });
    expect(normalizarLluvia(undefined)).toBeNull();
  });

  it('con números (2026-12-14): va a la última bailarina cuyo número escribió en el chat', () => {
    const conNumeros = normalizarLluvia({ m: 100, b: [{ nu: 3, c: '#E8508A', n: 'Ana' }, { nu: 5, c: '#3FA9E8', n: 'Bea' }] });
    const d = crearDetectorLluvia();
    const chat = (usuario: string, texto: string) => ({ tipo: 'chat' as const, usuario, texto });
    expect(d.alRegalo(regalo('Luis', '7', 200), conNumeros, {})).toMatchObject({ bailarina: '' });
    d.alChat(chat('Luis', '3 vamos'), conNumeros);
    expect(d.alRegalo(regalo('Luis', '7', 200), conNumeros, {})).toMatchObject({ bailarina: 'Ana', color: '#E8508A' });
    d.alChat(chat('Luis', '5'), conNumeros);
    d.alChat(chat('Luis', 'hola 3'), conNumeros); // el número tiene que ir primero
    expect(d.alRegalo(regalo('Luis', '7', 200), conNumeros, {})).toMatchObject({ bailarina: 'Bea' });
  });

  it('las piezas son siempre las mismas para la misma lluvia', () => {
    expect(piezasLluvia(3)).toEqual(piezasLluvia(3));
    expect(piezasLluvia(3)).toHaveLength(72);
  });
});
