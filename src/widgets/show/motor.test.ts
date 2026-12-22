// =============================================================================
// Pruebas del motor del «Show por rondas» (port de aurea-tools: packages/core/test/motor.test.ts
// y dinamicas.test.ts). Cambios respecto de allá:
//   - en Live Tools el regalo llega UNA vez, al terminar el combo (sin hora de inicio): los que
//     llegan en la validación valen para la ronda que acaba de terminar, y la ventana ×3 vale
//     para los combos que terminan dentro de ella;
//   - la Liga de la semana no está en el motor: se revisa lo que el motor manda a `anotar`.
// =============================================================================

import { describe, expect, it } from 'vitest';
import { CONFIG_INICIAL, factorEntrega, leerPronostico, Motor, puntosDeSerie } from './motor';
import type { Anotacion, Config, EventoShow, Persona } from './tipos';

const p = (uid: string, extra: Partial<Persona> = {}): Persona => ({ uid, apodo: uid, ...extra });
const chat = (m: Motor, uid: string, texto: string, t: number) => m.evento({ tipo: 'chat', persona: p(uid), texto, t }, t);
const regalo = (m: Motor, uid: string, monedas: number, t: number, giftId = '1') =>
  m.evento({ tipo: 'regalo', persona: p(uid), giftId, unidades: 1, monedas, t }, t);
const taps = (m: Motor, uid: string, cantidad: number, t: number, total?: number) =>
  m.evento((total === undefined ? { tipo: 'likes', persona: p(uid), cantidad, t } : { tipo: 'likes', persona: p(uid), cantidad, total, t }) as EventoShow, t);
const puntos = (m: Motor, t: number) => Object.fromEntries((m.publico(t).show?.bailarinas ?? []).map((b) => [b.id, b.puntos]));
const bailarina = (m: Motor, t: number, id: string) => m.publico(t).show?.bailarinas.find((b) => b.id === id);

/** Motor con las anotaciones para la liga guardadas en una lista. */
function crear(config: Partial<Config>): { m: Motor; anotadas: Anotacion[] } {
  const m = new Motor({ config });
  const anotadas: Anotacion[] = [];
  m.anotar = (a) => { anotadas.push(a); };
  return { m, anotadas };
}

/** Las victorias que se anotaron, por bailarina (como las sumaría la liga). */
function winsAnotados(anotadas: Anotacion[]): Record<string, number> {
  const wins: Record<string, number> = {};
  for (const a of anotadas) {
    if (a.tipo === 'campeona') wins[a.id] = (wins[a.id] ?? 0) + a.wins;
    else if (a.resultado.ganadora) wins[a.resultado.ganadora] = (wins[a.resultado.ganadora] ?? 0) + (a.resultado.wins[a.resultado.ganadora] ?? 0);
  }
  return wins;
}


// -----------------------------------------------------------------------------
// Motor (motor.test.ts de aurea)
// -----------------------------------------------------------------------------

const config: Partial<Config> = {
  bailarinas: [
    { id: 'a', nombre: 'Ana', color: '#FF8A3D', numero: 1 },
    { id: 'b', nombre: 'Bea', color: '#FF4FA3', numero: 2 },
    { id: 'c', nombre: 'Cami', color: '#3EA8FF', numero: 3 },
  ],
  rondas: 2,
  // Rondas: pausa 0-2 s, prep 2-3, ronda 3-13, valida 13-15, mvp 15-19; la FINAL igual desde 19 s; podio 38-43.
  dur: { pausa: 2, prep: 1, ronda: 10, valida: 2, mvp: 4, podio: 5, remontada: 10 },
  lx: 10,
  pp: [5, 3, 2],
  fd: true,
  wv: { r: 1, f: 2, s: 3, t: 1, m: 2, p: 1 },
  vx: { activa: false, x: 3, s: 5, av: 2 },
  asientos: { activa: false, n: 3, s: 5, x: 3, d: 5, min: 1, en: 3 },
  burbujas: { activas: true, lugares: 3, vida: 4 },
  mvp: true,
  ocultos: ['@oculta'],
};

describe('motor del show', () => {
  it('reparte serie con empates promediados y doble en la FINAL', () => {
    expect(puntosDeSerie({ a: 10, b: 7, c: 1 }, ['a', 'b', 'c'], [5, 3, 2], 1)).toEqual({ a: 5, b: 3, c: 2 });
    expect(puntosDeSerie({ a: 7, b: 7, c: 1 }, ['a', 'b', 'c'], [5, 3, 2], 2)).toEqual({ a: 8, b: 8, c: 4 });
  });

  it('juega un show completo: uniones, regalos, taps, MVP, serie, campeona y wins para la liga', () => {
    const { m, anotadas } = crear(config);
    m.iniciarShow(0);

    for (const [uid, n] of [['u1', '1'], ['u2', '#2'], ['u3', '3 💖'], ['u4', '1'], ['u6', '2'], ['u5', 'hola']] as const) {
      chat(m, uid, n, 500);
    }
    expect(m.publico(500).unidos).toBe(5);

    regalo(m, 'u1', 50, 1_000); // en pausa: no cuenta
    regalo(m, 'u2', 50, 2_500); // en prepárate: no cuenta
    regalo(m, 'u1', 100, 4_000);
    regalo(m, 'u4', 100, 4_500); // empata con u1, pero u1 llegó primero
    regalo(m, 'u2', 5, 5_000);
    taps(m, 'u3', 25, 6_000); // 2 puntos, sobran 5
    taps(m, 'u3', 7, 6_500); // 12 → 1 punto más

    m.tick(6_600);
    const a = bailarina(m, 6_600, 'a');
    expect(a?.puntos).toBe(200);
    expect(a?.lider?.persona.uid).toBe('u1');
    expect(a?.burbujas.map((x) => x.persona.uid)).toEqual(['u4']);
    expect(bailarina(m, 6_600, 'c')?.puntos).toBe(3);

    m.tick(9_000); // la burbuja de u4 se va: 4 s sin aportar
    expect(bailarina(m, 9_000, 'a')?.burbujas).toHaveLength(0);

    regalo(m, 'u2', 10, 12_900);
    regalo(m, 'u2', 30, 13_500); // ya en validación: es un combo que terminó, vale para la ronda
    m.tick(15_100);
    let show = m.publico(15_100).show;
    expect(show?.fase.tipo).toBe('mvp');
    expect(show?.ultimo).toMatchObject({ ronda: 1, ganadora: 'a', puntos: { a: 200, b: 45, c: 3 }, serie: { a: 5, b: 3, c: 2 } });
    expect(show?.ultimo?.mvps.a?.persona.uid).toBe('u1');
    expect(show?.ultimo?.mvps.b?.puntos).toBe(45);
    expect(show?.ultimo?.mvps.c).toMatchObject({ puntos: 3, taps: 32 });
    // La ronda se anota con la hora en que se cerró (al terminar la validación: 15 s).
    expect(anotadas[0]).toMatchObject({ tipo: 'ronda', show: '0', hora: 15_000, resultado: { ganadora: 'a', wins: { a: 1 } } });

    m.tick(19_500); // pausa de la FINAL: la ronda vuelve a cero
    expect(m.publico(19_500).show?.bailarinas.every((x) => x.puntos === 0)).toBe(true);

    regalo(m, 'u2', 300, 23_000);
    regalo(m, 'u3', 300, 23_500);
    m.tick(34_100);
    show = m.publico(34_100).show;
    expect(show?.ultimo).toMatchObject({ ronda: 2, final: true, ganadora: null, serie: { a: 4, b: 8, c: 8 } });

    m.tick(38_100);
    show = m.publico(38_100).show;
    expect(show?.fase.tipo).toBe('podio');
    expect(show?.campeona).toMatchObject({ id: 'b', wins: 3, mvp: { persona: { uid: 'u2' }, puntos: 345 } });
    expect(show?.winsShow).toEqual({ a: 1, b: 3, c: 0 });
    expect(anotadas.map((x) => x.tipo)).toEqual(['ronda', 'ronda', 'campeona']);
    expect(winsAnotados(anotadas)).toEqual({ a: 1, b: 3 });

    m.tick(50_000);
    expect(m.publico(50_000).show?.fase.terminado).toBe(true);
    expect(anotadas).toHaveLength(3); // nada se anota dos veces
  });

  it('muestra al MVP en curso y hasta dos burbujas recientes, regalos primero, con un contador', () => {
    const { m } = crear(config);
    m.iniciarShow(0);
    for (const uid of ['p1', 'p2', 'p3', 'p4', 'p5']) chat(m, uid, '1', 500);
    regalo(m, 'p1', 300, 4_000);
    regalo(m, 'p2', 10, 4_100);
    taps(m, 'p3', 30, 4_200);
    regalo(m, 'p4', 20, 4_300);
    regalo(m, 'p5', 5, 4_400);
    m.tick(4_500);
    const a = bailarina(m, 4_500, 'a');
    expect(a?.lider?.persona.uid).toBe('p1');
    expect(a?.burbujas.map((b) => b.persona.uid)).toEqual(['p5', 'p4']);
    expect(a?.extra).toBe(2);
  });

  it('esconde a quien pidió no salir en pantalla (por @usuario o por apodo)', () => {
    const { m } = crear({ ...config, ocultos: ['@oculta', 'Pepa'] });
    m.iniciarShow(0);
    const oculta = p('99', { apodo: 'Laura', usuario: 'oculta', foto: 'https://x/y.jpg' });
    m.evento({ tipo: 'chat', persona: oculta, texto: '2', t: 500 }, 500);
    m.evento({ tipo: 'regalo', persona: oculta, giftId: '1', unidades: 10, monedas: 10, t: 4_000 }, 4_000);
    expect(bailarina(m, 4_000, 'b')?.lider?.persona).toEqual({ uid: '99', apodo: 'Anónimo' });
    m.evento({ tipo: 'chat', persona: p('@pepa', { apodo: 'Pepa' }), texto: '3', t: 4_100 }, 4_100);
    m.evento({ tipo: 'regalo', persona: p('@pepa', { apodo: 'Pepa' }), giftId: '1', unidades: 1, monedas: 5, t: 4_200 }, 4_200);
    expect(bailarina(m, 4_200, 'c')?.lider?.persona.apodo).toBe('Anónimo');
  });

  it('terminar ronda salta a la validación y pausar congela el reloj', () => {
    const { m } = crear(config);
    m.iniciarShow(0);
    m.terminarRonda(5_000);
    expect(m.publico(5_000).show?.fase.tipo).toBe('valida');
    m.pausar(5_500);
    expect(m.publico(60_000).show?.fase).toMatchObject({ tipo: 'valida', pausado: true, restante: 1_500 });
    m.reanudar(60_000);
    expect(m.publico(61_600).show?.fase.tipo).toBe('mvp');
  });

  it('las uniones valen antes del show y para el show siguiente, hasta que se borran', () => {
    const { m } = crear(config);
    chat(m, 'u1', '2', 0); // todavía no hay show
    m.iniciarShow(1_000);
    regalo(m, 'u1', 40, 5_000);
    expect(bailarina(m, 5_000, 'b')?.puntos).toBe(40);
    m.terminarShow();
    m.iniciarShow(100_000);
    regalo(m, 'u1', 7, 104_000);
    expect(bailarina(m, 104_000, 'b')?.puntos).toBe(7);
    expect(m.publico(104_000).unidos).toBe(1);
    m.borrarUniones();
    regalo(m, 'u1', 7, 104_500);
    expect(bailarina(m, 104_500, 'b')?.puntos).toBe(7);
    expect(m.publico(104_500).unidos).toBe(0);
  });

  it('no suma taps ni regalos de quien no se unió', () => {
    const { m } = crear(config);
    m.iniciarShow(0);
    regalo(m, 'nadie', 500, 4_000);
    taps(m, 'nadie', 100, 4_100);
    expect(m.publico(4_200).show?.bailarinas.every((x) => x.puntos === 0)).toBe(true);
  });

  it('usa los números de la semana (no tienen que ser 1, 2, 3) y arregla los repetidos', () => {
    const { m } = crear({ ...config, bailarinas: [
      { id: 'a', nombre: 'Ana', color: '#f00', numero: 7 },
      { id: 'b', nombre: 'Bea', color: '#0f0', numero: 7 },
    ] });
    expect(m.config.bailarinas.map((b) => b.numero)).toEqual([7, 1]);
    m.iniciarShow(0);
    chat(m, 'u1', '7', 500);
    chat(m, 'u2', '1', 500);
    regalo(m, 'u1', 10, 4_000);
    regalo(m, 'u2', 3, 4_000);
    expect(puntos(m, 4_100)).toEqual({ a: 10, b: 3 });
  });

  it('guarda y recupera el show (una recarga de OBS sigue el mismo show)', () => {
    const { m } = crear(config);
    m.iniciarShow(0);
    chat(m, 'u1', '1', 500);
    regalo(m, 'u1', 25, 4_000);
    const copia = JSON.parse(JSON.stringify(m.exportarShow())) as unknown;
    const otro = new Motor({ config, uniones: m.uniones });
    otro.importarShow(copia);
    expect(otro.show?.id).toBe('0');
    expect(puntos(otro, 4_100).a).toBe(25);
    regalo(otro, 'u1', 5, 4_200);
    expect(puntos(otro, 4_300).a).toBe(30);
  });
});


// -----------------------------------------------------------------------------
// Dinámicas (dinamicas.test.ts de aurea)
// -----------------------------------------------------------------------------

// Cuatro bailarinas y tiempos cortos. Sin fase MVP, cada ronda dura 15 s:
// pausa 0-2, prep 2-3, ronda 3-13, validación 13-15 (la siguiente empieza en 15 s).
const base = (c: Partial<Config> = {}): Partial<Config> => ({
  ...CONFIG_INICIAL,
  bailarinas: [
    { id: 'a', nombre: 'Ana', color: '#FF8A3D', numero: 1 },
    { id: 'b', nombre: 'Bea', color: '#FF4FA3', numero: 2 },
    { id: 'c', nombre: 'Cami', color: '#3EA8FF', numero: 3 },
    { id: 'd', nombre: 'Dani', color: '#22C76E', numero: 4 },
  ],
  rondas: 2,
  dur: { pausa: 2, prep: 1, ronda: 10, valida: 2, mvp: 4, podio: 5, remontada: 10 },
  mvp: false,
  vx: { activa: false, x: 3, s: 5, av: 2 },
  asientos: { activa: false, n: 3, s: 5, x: 3, d: 5, min: 5, en: 3 },
  pronostico: { activo: false, pf: 'P' },
  factorEntrega: false,
  ...c,
});

function unirTodas(m: Motor, t = 500) {
  ['1', '2', '3', '4'].forEach((n, i) => chat(m, `u${i + 1}`, n, t));
}

describe('eliminación y final con remontada', () => {
  it('sale la última del acumulado desde la segunda ronda y la segunda baila sola por la brecha', () => {
    const { m, anotadas } = crear(base({ formato: 'elim' }));
    m.iniciarShow(0);
    unirTodas(m);
    regalo(m, 'u1', 100, 4_000);
    regalo(m, 'u2', 80, 4_000);
    regalo(m, 'u3', 60, 4_000);
    regalo(m, 'u4', 40, 4_000);
    m.tick(15_100);
    expect(m.publico(15_100).show?.fuera).toEqual([]); // la primera ronda no elimina

    regalo(m, 'u1', 50, 19_000);
    regalo(m, 'u2', 50, 19_000);
    regalo(m, 'u3', 10, 19_000);
    regalo(m, 'u4', 5, 19_000);
    m.tick(30_100);
    let show = m.publico(30_100).show;
    expect(show?.fuera).toEqual(['d']);
    expect(show?.ultimo).toMatchObject({ eliminada: 'd', ganadora: null });

    // Quien apoyaba a la eliminada no suma hasta elegir otra; su número ya no une.
    regalo(m, 'u4', 100, 34_000);
    chat(m, 'u4', '4', 34_100);
    regalo(m, 'u4', 100, 34_200);
    expect(puntos(m, 34_300).d).toBe(0);
    chat(m, 'u4', '3', 34_400);
    regalo(m, 'u4', 100, 34_500);
    regalo(m, 'u3', 100, 34_500);
    regalo(m, 'u1', 20, 34_500);
    regalo(m, 'u2', 10, 34_500);
    m.tick(45_100);
    show = m.publico(45_100).show;
    expect(show?.fuera).toEqual(['d', 'b']);
    expect(show?.fase).toMatchObject({ tipo: 'pausa', juego: 'remontada', b: 'a' });
    expect(show?.reto).toMatchObject({ b: 'a', rival: 'c', meta: 101 });

    // En la remontada todo le suma a la retadora, venga de quien venga.
    regalo(m, 'u3', 60, 49_000);
    regalo(m, 'u1', 50, 50_000);
    expect(m.publico(50_100).show?.reto).toMatchObject({ puntos: 110 });
    m.tick(63_100);
    show = m.publico(63_100).show;
    expect(show?.fase.tipo).toBe('confirma');
    expect(show?.ultimo).toMatchObject({ juego: 'remontada', alcanzo: true, ganadora: 'a', meta: 101 });

    m.tick(74_100);
    show = m.publico(74_100).show;
    expect(show?.fase.tipo).toBe('podio');
    expect(show?.campeona).toMatchObject({ id: 'a', wins: 3 });
    expect(show?.clasificacion).toEqual(['a', 'c', 'b', 'd']);
    // Ronda 1 (+1), remontada (+2) y campeona (+3).
    expect(winsAnotados(anotadas)).toEqual({ a: 6, c: 1 });
  });

  it('si la retadora no llega, la campeona es la primera', () => {
    const { m } = crear(base({ formato: 'elim', bailarinas: CONFIG_INICIAL.bailarinas.slice(0, 2) }));
    m.iniciarShow(0);
    chat(m, 'u1', '1', 500);
    chat(m, 'u2', '2', 500);
    regalo(m, 'u1', 100, 4_000);
    regalo(m, 'u2', 30, 4_000);
    // Con dos bailarinas: una ronda y la remontada (pausa 15-17, prep 17-18, remontada 18-28).
    m.tick(15_100);
    const [primera, segunda] = CONFIG_INICIAL.bailarinas;
    expect(m.publico(15_100).show?.reto).toMatchObject({ b: segunda?.id, rival: primera?.id, meta: 71 });
    regalo(m, 'u2', 50, 20_000);
    m.tick(33_100);
    expect(m.publico(33_100).show?.ultimo).toMatchObject({ alcanzo: false, ganadora: null });
    m.tick(44_100);
    expect(m.publico(44_100).show?.campeona?.id).toBe(primera?.id);
  });

  it('el repechaje devuelve a la eliminada si su equipo llega a la meta y agrega una ronda', () => {
    const { m, anotadas } = crear(base({ formato: 'elim', repechaje: { activo: true, s: 5, m: 1.2, mm: 10, n: 1 } }));
    m.iniciarShow(0);
    unirTodas(m);
    for (const [u, v] of [['u1', 100], ['u2', 80], ['u3', 60], ['u4', 40]] as const) regalo(m, u, v, 4_000);
    for (const [u, v] of [['u1', 50], ['u2', 50], ['u3', 10], ['u4', 5]] as const) regalo(m, u, v, 19_000);
    m.tick(30_100);
    let show = m.publico(30_100).show;
    expect(show?.ultimo).toMatchObject({ eliminada: 'd', repechaje: true });
    expect(show?.fase).toMatchObject({ tipo: 'repechaje', b: 'd' });
    // Brecha con la penúltima (Cami, 70) = 25; × 1,2 = 30.
    expect(show?.reto).toMatchObject({ b: 'd', rival: 'c', meta: 30 });

    regalo(m, 'u1', 40, 31_000); // va para Dani aunque u1 apoya a Ana
    m.tick(40_100); // repechaje 30-35 y validación 35-40
    show = m.publico(40_100).show;
    expect(show?.ultimo).toMatchObject({ juego: 'repechaje', alcanzo: true, ganadora: 'd' });
    expect(show?.fuera).toEqual([]);
    expect(show?.bloques.filter((b) => b.juego === 'ronda').length).toBe(4);
    expect(winsAnotados(anotadas).d).toBe(1);
  });

  it('el escudo salva una vez: sale la siguiente', () => {
    // Rondas de 30 s (no hay comodines en los últimos 10 s): R1 3-33, R2 38-68, cierre en 70 s.
    const dur = { pausa: 2, prep: 1, ronda: 30, valida: 2, mvp: 4, podio: 5, remontada: 10 };
    const { m } = crear(base({ formato: 'elim', dur, comodines: [{ g: '902', k: 'escudo', d: 20 }] }));
    m.iniciarShow(0);
    unirTodas(m);
    for (const [u, v] of [['u1', 100], ['u2', 80], ['u3', 60], ['u4', 40]] as const) regalo(m, u, v, 4_000);
    regalo(m, 'u4', 1, 39_000, '902');
    expect(bailarina(m, 39_100, 'd')?.escudo).toBe(true);
    m.tick(70_100);
    const show = m.publico(70_100).show;
    expect(show?.fuera).toEqual(['c']);
    expect(show?.bailarinas.find((b) => b.id === 'd')?.escudo).toBe(false);
  });

  it('eliminar, deshacer y repechaje a mano (órdenes del panel)', () => {
    const { m } = crear(base({ formato: 'elim' }));
    m.iniciarShow(0);
    unirTodas(m);
    m.eliminar('d', 5_000);
    expect(m.publico(5_100).show?.fuera).toEqual(['d']);
    m.deshacerEliminacion('d', 6_000);
    expect(m.publico(6_100).show?.fuera).toEqual([]);
  });
});

describe('multiplicadores', () => {
  it('la ventana x3 de la FINAL vale para los combos que terminan adentro y para los taps', () => {
    const { m } = crear(base({ rondas: 1, vx: { activa: true, x: 3, s: 5, av: 2 } }));
    m.iniciarShow(0);
    unirTodas(m);
    regalo(m, 'u1', 10, 6_000);
    expect(m.publico(7_000).show?.x3Pronto).toMatchObject({ x: 3, en: 8_000 });
    regalo(m, 'u1', 10, 9_000);
    regalo(m, 'u2', 10, 9_000);
    taps(m, 'u3', 30, 10_000);
    expect(m.publico(9_500).show?.multiplicador).toMatchObject({ x: 3, fuente: 'ventana' });
    expect(puntos(m, 10_100)).toMatchObject({ a: 40, b: 30, c: 9 });
    // Un combo que termina en la validación vale con el multiplicador del final de la ronda.
    regalo(m, 'u4', 10, 13_500);
    expect(m.publico(13_600).show?.fase.tipo).toBe('valida');
    expect(puntos(m, 13_600).d).toBe(30);
  });

  it('el reto de asientos da x3 cuando se llenan con personas distintas', () => {
    const { m } = crear(base());
    m.iniciarShow(0);
    unirTodas(m);
    expect(m.abrirAsientos(4_000)).toBe(true);
    regalo(m, 'u1', 5, 4_100);
    regalo(m, 'u1', 5, 4_200);
    regalo(m, 'u2', 1, 4_300); // menos del mínimo
    regalo(m, 'u2', 10, 4_400);
    expect(m.publico(4_450).show?.asientos?.ocupados.map((x) => x.uid)).toEqual(['u1', 'u2']);
    regalo(m, 'u3', 5, 4_500);
    const show = m.publico(4_600).show;
    expect(show?.asientos).toMatchObject({ lleno: 4_500, hasta: 9_500 });
    expect(show?.multiplicador).toMatchObject({ x: 3, fuente: 'asientos' });
    regalo(m, 'u4', 10, 5_000);
    expect(puntos(m, 5_100).d).toBe(30);
  });

  it('si no se llenan a tiempo, sale «Asientos sin llenar»; también se abren solos en el segundo en', () => {
    const { m } = crear(base({ asientos: { activa: true, n: 3, s: 5, x: 3, d: 5, min: 1, en: 3 } }));
    m.iniciarShow(0);
    unirTodas(m);
    m.tick(6_100); // la ronda empezó en 3 s: a los 3 s de ronda se abren
    expect(m.publico(6_100).show?.asientos).toMatchObject({ n: 3, lleno: null });
    regalo(m, 'u1', 5, 7_000);
    m.tick(11_200);
    const show = m.publico(11_200).show;
    expect(show?.asientos?.fallo).toBe(11_200);
    expect(show?.avisos.map((a) => a.texto)).toContain('Asientos sin llenar');
  });
});

describe('comodines', () => {
  const cm = base({
    dur: { pausa: 2, prep: 1, ronda: 30, valida: 2, mvp: 4, podio: 5, remontada: 10 },
    comodines: [
      { g: '900', k: 'turbo', d: 5 },
      { g: '901', k: 'congelar', d: 5 },
    ],
  });

  it('turbo duplica, congelar deja a la líder sin sumar, y respetan límites y recargas', () => {
    const { m } = crear(cm);
    m.iniciarShow(0);
    unirTodas(m);
    regalo(m, 'u2', 100, 4_000);
    regalo(m, 'u1', 99, 5_000, '900'); // activa turbo para Ana (sus monedas suman igual)
    let show = m.publico(5_100).show;
    expect(show?.bailarinas.find((b) => b.id === 'a')?.turbo).toBe(10_000);
    expect(show?.avisos[0]?.texto).toBe('u1 activó TURBO para #1 Ana');
    regalo(m, 'u1', 10, 6_000);
    expect(puntos(m, 6_100).a).toBe(119);

    regalo(m, 'u1', 1, 6_200, '901'); // Ana es la líder: congelar no la toca (su moneda suma x2)
    expect(bailarina(m, 6_300, 'a')?.congelada).toBeNull();
    expect(puntos(m, 6_300).a).toBe(121);
    regalo(m, 'u3', 1, 6_500, '901'); // Cami congela a la líder
    show = m.publico(6_600).show;
    expect(show?.bailarinas.find((b) => b.id === 'a')?.congelada).toBe(11_500);
    regalo(m, 'u1', 10, 7_000);
    taps(m, 'u1', 50, 7_100);
    expect(puntos(m, 7_200).a).toBe(121);

    regalo(m, 'u1', 1, 12_000, '900'); // turbo ya terminó, pero sigue la recarga
    expect(bailarina(m, 12_100, 'a')?.turbo).toBeNull();
    regalo(m, 'u2', 1, 26_000, '900'); // últimos 10 s: no hay comodines
    expect(bailarina(m, 26_100, 'b')?.turbo).toBeNull();
  });
});

describe('ronda relámpago de taps', () => {
  it('solo cuentan los taps, 1 tap = 1 punto, y la ganadora suma puntos de serie y wins', () => {
    // R1: 0-15; taps: prep 15-16, taps 16-21, validación 21-24; FINAL desde 24 s.
    const { m, anotadas } = crear(base({ tapsRonda: { activa: true, s: 5, pr: 2 } }));
    m.iniciarShow(0);
    unirTodas(m);
    m.tick(16_100);
    expect(m.publico(16_100).show?.fase).toMatchObject({ tipo: 'taps', juego: 'taps' });
    taps(m, 'u1', 7, 17_000);
    taps(m, 'u2', 3, 17_000);
    regalo(m, 'u2', 100, 17_500);
    expect(puntos(m, 17_600)).toMatchObject({ a: 7, b: 3 });
    m.tick(24_100);
    const show = m.publico(24_100).show;
    expect(show?.ultimo).toMatchObject({ juego: 'taps', ganadora: 'a', serie: { a: 2 }, wins: { a: 1 } });
    expect(show?.bailarinas.find((b) => b.id === 'a')?.trofeos).toBe(0);
    expect(anotadas.at(-1)).toMatchObject({ tipo: 'ronda', resultado: { juego: 'taps', ganadora: 'a' } });
  });
});

describe('pronóstico del público', () => {
  it('«P3» pronostica en la pausa sin unir, vale el último y al cerrar cuenta aciertos y profetas', () => {
    expect(leerPronostico('p 3', 'P')).toBe(3);
    expect(leerPronostico('P03', 'P')).toBe(3);
    expect(leerPronostico('3', 'P')).toBeNull();
    const { m } = crear(base({ pronostico: { activo: true, pf: 'P' } }));
    m.iniciarShow(0);
    unirTodas(m);
    chat(m, 'u1', 'P2', 600);
    chat(m, 'u2', 'p 2', 700);
    chat(m, 'u3', 'P03', 800);
    chat(m, 'u3', 'P1', 900);
    chat(m, 'u9', 'P2', 1_000);
    const vista = m.publico(1_100);
    expect(vista.show?.pronostico).toMatchObject({ abierto: true, total: 4, votos: { b: 3, a: 1 } });
    expect(vista.unidos).toBe(4); // «P2» no une
    chat(m, 'u5', 'P4', 4_000); // en la ronda ya está cerrado
    regalo(m, 'u2', 50, 5_000);
    m.tick(15_100);
    const show = m.publico(15_100).show;
    expect(show?.ultimo?.pronostico).toEqual({ total: 4, aciertos: 3 });
    expect(show?.profetas.map((x) => x.persona.uid).sort()).toEqual(['u1', 'u2', 'u9']);
  });
});

describe('tap taps', () => {
  it('el factor de entrega corrige los taps con el total de likes del LIVE', () => {
    expect(factorEntrega({ vistos: 20, totalInicio: 90, totalUltimo: 140 })).toBe(2.5);
    expect(factorEntrega({ vistos: 20, totalInicio: 90, totalUltimo: 100 })).toBe(1);
    expect(factorEntrega({ vistos: 1, totalInicio: 0, totalUltimo: 100 })).toBe(5);
    const { m } = crear(base({ factorEntrega: true }));
    m.iniciarShow(0);
    unirTodas(m);
    taps(m, 'u1', 10, 4_000, 100);
    taps(m, 'u1', 10, 5_000, 140);
    expect(bailarina(m, 5_100, 'a')).toMatchObject({ puntos: 2, taps: 20, tapsPts: 2 });
    m.tick(15_100);
    expect(m.publico(15_100).show?.ultimo).toMatchObject({ factor: 2.5, puntos: { a: 5 }, tapsPts: { a: 5 }, taps: { a: 20 } });
  });
});
