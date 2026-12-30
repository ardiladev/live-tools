// Pruebas del Duelo VS: qué le pasa a cada mitad, el efecto de cada ronda y el motor con 2 equipos.
import { describe, expect, it } from 'vitest';
import { GRACIA_MS } from '../../nucleo/juego';
import { leerReloj } from '../../nucleo/reloj';
import type { RelojRonda } from '../../tipos/reloj';
import { MAX_APOYOS } from '../barraActivacion/motor';
import { conAlfa } from '../../nucleo/tema';
import { EFECTOS, efectoDeRonda, eleccionDe, mezclar, textoCartel } from './config';
import { anchosDuelo, crearMotorDuelo, ESPACIO_MINIMO, faseDuelo } from './motor';

const AHORA = 1_800_000_000_000;
const corriendo = (restanteMs: number): RelojRonda => ({ e: 'corre', d: 180, fin: AHORA + restanteMs, r: 0 });
const fase = (reloj: RelojRonda, puntos: number[], opciones: { enVivo?: boolean; ahora?: number } = {}) =>
  faseDuelo(leerReloj(reloj, opciones.ahora ?? AHORA), reloj, puntos, { ahora: AHORA, ...opciones });

describe('faseDuelo', () => {
  it('antes de empezar nadie está atrapada', () => {
    expect(fase({ e: 'listo', d: 180 }, [0, 0])).toEqual({ fase: 'juego', perdedor: null, ganador: null });
  });

  it('durante todo el duelo, quien va perdiendo ya está atrapada (si está encendido)', () => {
    expect(fase(corriendo(170_000), [10, 30])).toEqual({ fase: 'juego', perdedor: 0, ganador: null });
    expect(fase(corriendo(60_000), [40, 30])).toEqual({ fase: 'juego', perdedor: 1, ganador: null });
    expect(fase(corriendo(5000), [40, 30]).perdedor).toBe(1);
    // En pausa sigue atrapada.
    expect(fase({ e: 'pausa', d: 180, r: 60 }, [40, 30]).perdedor).toBe(1);
    // Empatadas (o en 0 las dos): nadie va perdiendo.
    expect(fase(corriendo(60_000), [30, 30]).perdedor).toBeNull();
    expect(fase(corriendo(60_000), [0, 0]).perdedor).toBeNull();
    // Apagado: durante el duelo no le pasa nada a nadie.
    expect(fase(corriendo(5000), [40, 30], { enVivo: false }).perdedor).toBeNull();
  });

  it('en los 3 s de gracia sigue atrapada quien va perdiendo (puede cambiar con los últimos regalos)', () => {
    const recien: RelojRonda = { e: 'corre', d: 180, fin: AHORA - 1000, r: 0 };
    expect(fase(recien, [5, 9])).toEqual({ fase: 'conteo', perdedor: 0, ganador: null });
    expect(fase(recien, [12, 9]).perdedor).toBe(1);
    expect(fase(recien, [5, 9], { enVivo: false }).perdedor).toBeNull();
  });

  it('al terminar, espera la gracia y luego atrapa a quien perdió', () => {
    const recien: RelojRonda = { e: 'corre', d: 180, fin: AHORA - 1000, r: 0 };
    expect(fase(recien, [5, 9]).fase).toBe('conteo');
    const pasada: RelojRonda = { e: 'corre', d: 180, fin: AHORA - GRACIA_MS - 1, r: 0 };
    expect(fase(pasada, [5, 9])).toEqual({ fase: 'atrapada', perdedor: 0, ganador: 1 });
    expect(fase(pasada, [12, 9])).toEqual({ fase: 'atrapada', perdedor: 1, ganador: 0 });
  });

  it('si terminan empatadas (o sin monedas) nadie queda atrapada', () => {
    const pasada: RelojRonda = { e: 'corre', d: 180, fin: AHORA - GRACIA_MS - 1, r: 0 };
    expect(fase(pasada, [7, 7]).fase).toBe('empate');
    expect(fase(pasada, [0, 0]).fase).toBe('empate');
  });
});

describe('anchosDuelo', () => {
  it('cada una conserva su espacio aunque no tenga puntos, y empatadas van a la mitad', () => {
    expect(anchosDuelo([0, 0])).toEqual([50, 50]);
    expect(anchosDuelo([30, 30])).toEqual([50, 50]);
    expect(anchosDuelo([100, 0])).toEqual([100 - ESPACIO_MINIMO, ESPACIO_MINIMO]);
    expect(anchosDuelo([0, 5])).toEqual([ESPACIO_MINIMO, 100 - ESPACIO_MINIMO]);
  });

  it('con mucha ventaja, un regalo todavía mueve la barra', () => {
    expect(anchosDuelo([1000, 50])[1]).toBeGreaterThan(anchosDuelo([1000, 10])[1]);
  });
});

describe('efecto de la ronda', () => {
  it('uno elegido es siempre ese; uno desconocido es «al azar»', () => {
    expect(efectoDeRonda('hielo', 123)).toBe('hielo');
    expect(eleccionDe('celda')).toBe('celda');
    expect(eleccionDe('lava')).toBe('azar');
    expect(eleccionDe(undefined)).toBe('azar');
  });

  it('al azar: la misma ronda da siempre el mismo y las rondas traen los cuatro', () => {
    const ronda = 1_763_000_000_000;
    expect(efectoDeRonda('azar', ronda)).toBe(efectoDeRonda('azar', ronda));
    const vistos = new Set(Array.from({ length: 40 }, (_, i) => efectoDeRonda('azar', ronda + i * 37_000)));
    expect([...vistos].sort()).toEqual([...EFECTOS].sort());
  });
});

describe('colores y carteles', () => {
  it('mezcla con blanco o negro sin color-mix', () => {
    expect(mezclar('#000000', 1)).toBe('#ffffff');
    expect(mezclar('#ffffff', -1)).toBe('#000000');
    expect(mezclar('#804020', 0)).toBe('#804020');
    expect(mezclar('rojo', 0.5)).toBe('rojo');
    expect(conAlfa('#ff0080', 0.5)).toBe('rgba(255, 0, 128, 0.5)');
  });

  it('el cartel propio se limpia y se acorta; vacío = el de siempre', () => {
    expect(textoCartel('  ¡A   la cárcel!  ', 'x')).toBe('¡A la cárcel!');
    expect(textoCartel('', '¡Congelada!')).toBe('¡Congelada!');
    expect(textoCartel('a'.repeat(40), 'x')).toHaveLength(22);
  });
});

describe('motor del duelo', () => {
  it('juega con 2 equipos aunque lleguen más, y suma como la Barra de activación', () => {
    const motor = crearMotorDuelo();
    motor.aplicarConfig({
      eq: [{ n: 'Ana', g: '1', v: 1 }, { n: 'Bea', g: '2', v: 5 }, { n: 'Sobra', g: '3' }],
      ef: 'telarana', ro: 7, tp: '¡Presa!',
      t: { e: 'corre', d: 180, fin: Date.now() + 60_000 },
    });
    let e = motor.obtener();
    expect(e.equipos.map((x) => x.nombre)).toEqual(['Ana', 'Bea']);
    expect(e.efecto).toBe('telarana');
    expect(e.cartelPierde).toBe('¡Presa!');
    expect(e.cartelGana).toBe('¡Ganadora!');

    // Se une a Bea con su activador (suma 5) y luego cualquier regalo suyo le suma.
    motor.alEvento({ tipo: 'regalo', usuario: 'Leo', uid: 'u1', giftId: '2', nombre: '', cantidad: 1, diamantes: 0, imagen: '' });
    motor.alEvento({ tipo: 'regalo', usuario: 'Leo', uid: 'u1', giftId: '99', nombre: '', cantidad: 2, diamantes: 10, imagen: '' });
    // Quien no se unió no suma.
    motor.alEvento({ tipo: 'regalo', usuario: 'Eva', uid: 'u2', giftId: '99', nombre: '', cantidad: 1, diamantes: 100, imagen: '' });
    e = motor.obtener();
    expect(e.puntos).toEqual([0, 25]);
    expect(e.miembros).toEqual([0, 1]);
  });

  const regalo = (n: number, giftId: string, diamantes: number, foto?: string) =>
    ({ tipo: 'regalo' as const, usuario: `P${n}`, uid: `u${n}`, giftId, nombre: '', cantidad: 1, diamantes, imagen: '', ...(foto ? { foto } : {}) });
  const config = (w: string) => ({
    w, ro: 1, eq: [{ n: 'Ana', g: '1', v: 1 }, { n: 'Bea', g: '2', v: 1 }], t: { e: 'corre', d: 180, fin: Date.now() + 60_000 },
  });

  it('publica quién apoya a cada una, con su foto, y pasa de lado a quien se cambia', () => {
    const motor = crearMotorDuelo();
    motor.aplicarConfig(config('apoyos'));
    motor.alEvento(regalo(1, '1', 1));
    motor.alEvento(regalo(2, '1', 1, 'https://x/2.webp'));
    motor.alEvento(regalo(1, '99', 1, 'https://x/1.webp')); // la foto puede llegar después
    motor.alEvento(regalo(2, '99', 1, 'https://x/2.webp?firma=otra')); // se queda la primera
    expect(motor.obtener().apoyos).toEqual([
      [{ clave: 'u1', nombre: 'P1', foto: 'https://x/1.webp' }, { clave: 'u2', nombre: 'P2', foto: 'https://x/2.webp' }], [],
    ]);
    motor.alEvento(regalo(1, '2', 1));
    expect(motor.obtener().apoyos.map((l) => l.map((a) => a.clave))).toEqual([['u2'], ['u1']]);
  });

  it('con más personas de las que se muestran, quedan las que más aportan y las últimas', () => {
    const motor = crearMotorDuelo();
    motor.aplicarConfig(config('muchas'));
    motor.alEvento(regalo(0, '1', 500));
    for (let n = 1; n <= MAX_APOYOS + 4; n++) motor.alEvento(regalo(n, '1', 1));
    const claves = motor.obtener().apoyos[0]!.map((a) => a.clave);
    expect(claves).toHaveLength(MAX_APOYOS);
    expect(claves[0]).toBe('u0');
    expect(claves[1]).toBe('u6');
    expect(claves.at(-1)).toBe(`u${MAX_APOYOS + 4}`);
  });
});

describe('rondas de la serie en el motor', () => {
  const eq = [{ n: 'Ana', bi: ['ana'] }, { n: 'Eva', bi: ['eva'] }];
  it('suma cada ronda una vez, sigue en la siguiente y se queda en 0 sin `mj`', () => {
    const motor = crearMotorDuelo();
    motor.aplicarConfig({ eq, mj: 3, se: 100, ro: 100 });
    motor.anotarRonda(100, null);
    motor.anotarRonda(100, 1);
    motor.anotarRonda(100, 1);
    expect(motor.obtener().serie.g).toEqual({ 100: 1 });
    motor.aplicarConfig({ eq, mj: 3, se: 100, ro: 200 });
    expect(motor.obtener()).toMatchObject({ mejorDe: 3, serie: { g: { 100: 1 } } });
    const viejo = crearMotorDuelo();
    viejo.aplicarConfig({ eq, ro: 100 });
    viejo.anotarRonda(100, 1);
    expect(viejo.obtener()).toMatchObject({ mejorDe: null, serie: { g: {} } });
  });
});
