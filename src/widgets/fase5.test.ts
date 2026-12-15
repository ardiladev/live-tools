// Pruebas de la fase 5: encuesta, trivia y sorteo; bingo de regalos; lluvia de regalos y pausa.
import { describe, expect, it } from 'vitest';
import type { EventoChat, EventoRegalo } from '../tipos/eventos';
import { crearDetectorLluvia, normalizarLluvia, piezasLluvia } from './alertas/reglasLluvia';
import { crearMotorBoveda, lineasCompletas } from './boveda/motor';
import { nombresDelGiro } from './encuesta/Encuesta';
import { acertaron, crearMotorEncuesta, elegirGanador, votosDe, type Persona } from './encuesta/motor';
import { mejoresApoyos } from './pantalla/motor';
import { normalizarLive } from './pantalla/motor';

const chat = (usuario: string, texto: string): EventoChat => ({ tipo: 'chat', usuario, texto });
const regalo = (usuario: string, giftId: string, diamantes = 1, cantidad = 1): EventoRegalo => ({
  tipo: 'regalo', usuario, giftId, nombre: 'Regalo', cantidad, diamantes, imagen: '',
});
const corriendo = { e: 'corre', fin: Date.now() + 60000, r: 0 };

describe('Encuesta', () => {
  it('el chat vota con la letra, el número o la opción; vale el último voto', () => {
    const m = crearMotorEncuesta();
    m.aplicarConfig({ mo: 'en', ro: 1, t: corriendo, op: ['Salsa', 'Bachata', 'Reggaetón'] });
    m.alEvento(chat('Ana', 'a'));
    m.alEvento(chat('Luis', '2'));
    m.alEvento(chat('Sofi', 'reggaeton!!'));
    m.alEvento(chat('Pepe', 'hola'));
    expect(votosDe(m.obtener())).toEqual([1, 1, 1]);
    m.alEvento(chat('Ana', 'B 🔥'));
    expect(votosDe(m.obtener())).toEqual([0, 2, 1]);
  });

  it('sin cambiar el voto, vale el primero; los regalos suman votos', () => {
    const m = crearMotorEncuesta();
    m.aplicarConfig({ mo: 'en', ro: 1, t: corriendo, op: ['Sí', 'No'], cv: 0, vr: 10 });
    m.alEvento(chat('Ana', 'A'));
    m.alEvento(chat('Ana', 'B'));
    m.alEvento(regalo('Ana', '1', 25));
    expect(votosDe(m.obtener())).toEqual([3, 0]);
  });

  it('con el reloj sin iniciar, nadie vota', () => {
    const m = crearMotorEncuesta();
    m.aplicarConfig({ mo: 'en', ro: 1, t: { e: 'listo', d: 60 }, op: ['Sí', 'No'] });
    m.alEvento(chat('Ana', 'A'));
    expect(votosDe(m.obtener())).toEqual([0, 0]);
  });
});

describe('Trivia', () => {
  it('vale la primera respuesta y se ve quién acertó primero', () => {
    const m = crearMotorEncuesta();
    m.aplicarConfig({ mo: 'tr', ro: 1, t: corriendo, op: ['Bogotá', 'Lima'], ok: 0 });
    m.alEvento(chat('Luis', 'B'));
    m.alEvento(chat('Luis', 'A'));
    m.alEvento(chat('Ana', 'a'));
    m.alEvento(chat('Sofi', 'Bogotá'));
    expect(acertaron(m.obtener()).map((p) => p.nombre)).toEqual(['Ana', 'Sofi']);
  });
});

describe('Sorteo', () => {
  it('entra con la palabra o el regalo, una vez por persona; los regalos dan boletos', () => {
    const m = crearMotorEncuesta();
    m.aplicarConfig({ mo: 'so', ro: 1, ab: 1, pc: '!sorteo', pg: '5655', tb: 10 });
    m.alEvento(chat('Ana', '!Sorteo'));
    m.alEvento(chat('Ana', '!sorteo'));
    m.alEvento(chat('Luis', 'quiero'));
    m.alEvento(regalo('Pepe', '5655', 1));
    m.alEvento(regalo('Luis', '999', 50));
    m.alEvento(regalo('Ana', '999', 30));
    const inscritas = m.obtener().personas.filter((p) => p.opcion >= 0);
    expect(inscritas.map((p) => [p.nombre, p.monedas])).toEqual([['Pepe', 1], ['Ana', 30]]);
  });

  it('«Sortear» elige siempre al mismo para la misma orden y cierra las inscripciones', () => {
    const personas: Persona[] = ['Ana', 'Luis', 'Sofi', 'Pepe'].map((nombre, i) => ({ id: nombre, nombre, opcion: 0, monedas: 0, orden: i }));
    expect(elegirGanador(personas, 0, 123)?.nombre).toBe(elegirGanador(personas, 0, 123)?.nombre);
    expect(elegirGanador([], 0, 1)).toBeNull();
    const m = crearMotorEncuesta();
    m.aplicarConfig({ mo: 'so', ro: 2, ab: 1, pc: 'yo', sr: 0 });
    m.alEvento(chat('Ana', 'yo'));
    m.alEvento(chat('Luis', 'yo'));
    m.aplicarConfig({ mo: 'so', ro: 2, ab: 1, pc: 'yo', sr: 555 });
    const g = m.obtener().ganador;
    expect(['Ana', 'Luis']).toContain(g?.nombre);
    expect(g?.animar).toBe(true);
    m.alEvento(chat('Sofi', 'yo'));
    expect(m.obtener().personas).toHaveLength(2);
    expect(nombresDelGiro(['Ana', 'Luis'], 'Luis', 555).at(-1)).toBe('Luis');
  });
});

describe('Bingo de regalos', () => {
  const cfg = { md: 'bingo' as const, ro: 1, bn: 2, bp: 'Baile', sec: 'Premio mayor', bg: ['1', '2', '3', '4', '5', '6', '7', '8', ''].map((g) => (g ? { g, n: `R${g}` } : {})) };

  it('cada regalo marca su casilla; una línea y luego el cartón lleno', () => {
    const m = crearMotorBoveda();
    m.aplicarConfig(cfg);
    m.alEvento(regalo('Ana', '1', 1, 2));
    m.alEvento(regalo('Ana', '2', 1, 1));
    expect(lineasCompletas(m.obtener())).toEqual([]);
    m.alEvento(regalo('Ana', '2', 1, 5));
    m.alEvento(regalo('Ana', '3', 1, 2));
    expect(lineasCompletas(m.obtener())).toEqual([0]);
    expect(m.obtener().linea?.cuantas).toBe(1);
    for (const g of ['4', '5', '6', '7', '8']) m.alEvento(regalo('Luis', g, 1, 2));
    expect(m.obtener().abierta).toBe(true);
  });

  it('un regalo que no está en el cartón no marca nada', () => {
    const m = crearMotorBoveda();
    m.aplicarConfig(cfg);
    m.alEvento(regalo('Ana', '99', 1000));
    expect(m.obtener().marcas.every((x) => x === 0)).toBe(true);
    expect(m.obtener().abierta).toBe(false);
  });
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

describe('Pantalla de pausa', () => {
  it('los mejores apoyos juntan a la misma persona entre bailarinas', () => {
    const live = normalizarLive({
      sesion: 's', hasta: 1, bailarinas: [
        { b: 'ana', m: 300, p: 2, f: [['Luis', 200], ['Sofi', 100]] },
        { b: 'bea', m: 250, p: 2, f: [['luis', 150], ['Pepe', 100]] },
      ],
    });
    expect(mejoresApoyos(live, 2)).toEqual([['Luis', 350], ['Sofi', 100]]);
  });
});
