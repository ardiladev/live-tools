// Pruebas de la encuesta, la trivia y el sorteo (motor.ts).
import { describe, expect, it } from 'vitest';
import type { EventoChat, EventoRegalo } from '../../tipos/eventos';
import { nombresDelGiro } from './Encuesta';
import { acertaron, crearMotorEncuesta, elegirGanador, votosDe, type Persona } from './motor';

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
