// @vitest-environment jsdom
// Pruebas del Activador: con el tiempo terminado los regalos ya no suman (salvo los 3 s de gracia).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoRegalo } from '../../tipos/eventos';
import type { RelojRonda } from '../../tipos/reloj';
import type { ConfigActivador } from './config';
import { donantesVisibles } from './donantes';
import { crearMotorActivador } from './motor';

const T = 1_793_898_000_000; // una hora cualquiera (ms)

const rosa: EventoRegalo = { tipo: 'regalo', usuario: 'A', giftId: '5655', nombre: 'Rose', cantidad: 1, diamantes: 1, imagen: '' };

function motorCon(t: RelojRonda, sr = 0) {
  const cfg: ConfigActivador = { ti: '', j: [{ i: 'm1', n: 'Ana', g: '5655', gn: 'Rose', v: 1 }], t, ro: 1, sr, s: 0 };
  const motor = crearMotorActivador();
  motor.aplicarConfig(cfg);
  return motor;
}
const puntos = (motor: ReturnType<typeof crearMotorActivador>) => motor.obtener().puntos.m1 || 0;

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(T); localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); });

describe('activador: cuándo suma un regalo', () => {
  it('con el reloj en marcha suma', () => {
    const motor = motorCon({ e: 'corre', d: 60, fin: T + 30000 });
    motor.alEvento(rosa);
    expect(puntos(motor)).toBe(1);
  });

  it('terminado el tiempo ya no suma, aunque `sr` esté apagado', () => {
    const motor = motorCon({ e: 'corre', d: 60, fin: T - 10000 });
    motor.alEvento(rosa);
    expect(puntos(motor)).toBe(0);
  });

  it('los combos que cierran en los 3 s de gracia del final todavía cuentan', () => {
    const motor = motorCon({ e: 'corre', d: 60, fin: T - 2000 });
    motor.alEvento(rosa);
    expect(puntos(motor)).toBe(1);
  });

  it('el reloj termina con la ronda en curso: suma antes y deja de sumar después', () => {
    const motor = motorCon({ e: 'corre', d: 60, fin: T + 5000 });
    motor.alEvento(rosa);
    vi.setSystemTime(T + 5000 + 3000); // fin + gracia
    motor.alEvento(rosa);
    expect(puntos(motor)).toBe(1);
  });

  it('sin `sr`, antes de empezar y en pausa sigue sumando (como siempre)', () => {
    const listo = motorCon({ e: 'listo', d: 60 });
    listo.alEvento(rosa);
    expect(puntos(listo)).toBe(1);
    localStorage.clear(); // otro widget, sin los puntos que guardó el anterior
    const pausa = motorCon({ e: 'pausa', d: 60, r: 20000 });
    pausa.alEvento(rosa);
    expect(puntos(pausa)).toBe(1);
  });

  it('con `sr`, antes de empezar no suma', () => {
    const motor = motorCon({ e: 'listo', d: 60 }, 1);
    motor.alEvento(rosa);
    expect(puntos(motor)).toBe(0);
  });

  it('al reiniciar la ronda (reloj listo, `ro` nuevo) vuelve a sumar desde 0', () => {
    const motor = motorCon({ e: 'corre', d: 60, fin: T - 10000 });
    motor.alEvento(rosa);
    motor.aplicarConfig({ ti: '', j: [{ i: 'm1', n: 'Ana', g: '5655', gn: 'Rose', v: 1 }], t: { e: 'listo', d: 60 }, ro: 2, sr: 0, s: 0 });
    motor.alEvento(rosa);
    expect(puntos(motor)).toBe(1);
  });
});

describe('activador: el regalo la enciende `ta` segundos', () => {
  function activador(ta: number | undefined, ps?: number) {
    const cfg: ConfigActivador = { ti: '', j: [{ i: 'm1', n: 'Ana', g: '5655', gn: 'Rose', v: 1 }], t: { e: 'listo', d: 60 }, ro: 1, s: 0, ta, ps };
    const motor = crearMotorActivador();
    motor.aplicarConfig(cfg);
    return motor;
  }

  it('sin `ta` no hay activación (el marcador de siempre)', () => {
    const motor = activador(undefined);
    motor.alEvento(rosa);
    expect(motor.obtener().segundosActiva).toBe(0);
    expect(motor.obtener().activas).toEqual({});
    expect(puntos(motor)).toBe(1);
  });

  it('con `ta` queda activa hasta ahora + ta y suma igual', () => {
    const motor = activador(20);
    motor.alEvento(rosa);
    expect(motor.obtener().activas.m1).toBe(T + 20000);
    expect(puntos(motor)).toBe(1);
  });

  it('otro regalo mientras sigue activa vuelve a empezar la cuenta', () => {
    const motor = activador(20);
    motor.alEvento(rosa);
    vi.setSystemTime(T + 15000);
    motor.alEvento(rosa);
    expect(motor.obtener().activas.m1).toBe(T + 35000);
  });

  it('con el tiempo terminado no se enciende', () => {
    const motor = crearMotorActivador();
    motor.aplicarConfig({ j: [{ i: 'm1', g: '5655' }], t: { e: 'corre', d: 60, fin: T - 10000 }, ro: 1, ta: 20 });
    motor.alEvento(rosa);
    expect(motor.obtener().activas).toEqual({});
  });

  it('`ps` = 0 oculta el puntaje; `ta` se limita a 1 hora', () => {
    expect(activador(20, 0).obtener().mostrarPuntos).toBe(false);
    expect(activador(20).obtener().mostrarPuntos).toBe(true);
    expect(activador(99999).obtener().segundosActiva).toBe(3600);
  });

  it('si OBS recarga la fuente, la que estaba activa sigue activa (misma ronda)', () => {
    const cfg: ConfigActivador = { w: 'prueba-activador', j: [{ i: 'm1', g: '5655' }], t: { e: 'listo', d: 60 }, ro: 7, ta: 20 };
    const antes = crearMotorActivador();
    antes.aplicarConfig(cfg);
    antes.alEvento(rosa);
    vi.setSystemTime(T + 5000);
    const despues = crearMotorActivador();
    despues.aplicarConfig(cfg);
    expect(despues.obtener().activas.m1).toBe(T + 20000);
    const otraRonda = crearMotorActivador();
    otraRonda.aplicarConfig({ ...cfg, ro: 8 });
    expect(otraRonda.obtener().activas).toEqual({});
  });
});

describe('activador por monedas (`tm`): el tiempo depende de lo que vale el regalo', () => {
  // 0,5 s por moneda: 10 monedas = 5 s, 20 monedas = 10 s.
  function porMonedas(tm = 0.5) {
    const motor = crearMotorActivador();
    motor.aplicarConfig({ j: [{ i: 'm1', g: '5655', v: 1 }, { i: 'm2', g: '5780', v: 10 }], t: { e: 'listo', d: 60 }, ro: 1, ta: 30, tm });
    return motor;
  }
  const ramo = (cantidad = 1): EventoRegalo => ({ ...rosa, giftId: '5780', nombre: 'Bouquet', diamantes: 10, cantidad });

  it('un regalo de 10 monedas la enciende 5 s y uno de 20 monedas 10 s', () => {
    const motor = porMonedas();
    motor.alEvento(ramo());
    expect(motor.obtener().activas.m2).toBe(T + 5000);
    localStorage.clear(); // otro widget, sin lo que guardó el anterior
    const otro = porMonedas();
    otro.alEvento({ ...ramo(), diamantes: 20 });
    expect(otro.obtener().activas.m2).toBe(T + 10000);
  });

  it('un combo de 20 rosas (1 moneda) la enciende 10 s y suma 20 puntos', () => {
    const motor = porMonedas();
    motor.alEvento({ ...rosa, cantidad: 20 });
    expect(motor.obtener().activas.m1).toBe(T + 10000);
    expect(puntos(motor)).toBe(20);
  });

  it('un combo que llega en partes suma lo mismo, y otro regalo se suma a lo que le quedaba', () => {
    const motor = porMonedas();
    motor.alEvento({ ...rosa, cantidad: 5 });
    motor.alEvento({ ...rosa, cantidad: 15 });
    expect(motor.obtener().activas.m1).toBe(T + 10000);
    vi.setSystemTime(T + 4000); // le quedan 6 s
    motor.alEvento(ramo()); // a la otra integrante no le cambia nada
    motor.alEvento({ ...rosa, cantidad: 10 }); // + 5 s
    expect(motor.obtener().activas.m1).toBe(T + 15000);
    expect(motor.obtener().largos.m1).toBe(11000);
  });

  it('si ya se había apagado, empieza desde ahora; el tope es 1 hora encendida', () => {
    const motor = porMonedas();
    motor.alEvento({ ...rosa, cantidad: 2 });
    vi.setSystemTime(T + 60000);
    motor.alEvento({ ...rosa, cantidad: 2 });
    expect(motor.obtener().activas.m1).toBe(T + 61000);
    motor.alEvento({ ...rosa, diamantes: 30000, cantidad: 1 });
    expect(motor.obtener().activas.m1).toBe(T + 60000 + 3600000);
  });

  it('sin precio de TikTok vale lo configurado; sin `tm`, el tiempo fijo de siempre', () => {
    const motor = porMonedas();
    motor.alEvento({ ...ramo(3), diamantes: 0 });
    expect(motor.obtener().activas.m2).toBe(T + 15000);
    localStorage.clear();
    const fijo = crearMotorActivador();
    fijo.aplicarConfig({ j: [{ i: 'm1', g: '5655' }], t: { e: 'listo', d: 60 }, ro: 1, ta: 30 });
    fijo.alEvento({ ...rosa, cantidad: 20 });
    expect(fijo.obtener().activas.m1).toBe(T + 30000);
  });
});

describe('cualquier regalo (`cq`): quien activa a una queda con ella', () => {
  const ana = { ...rosa, uid: '111', usuario: 'Ana' };
  const leon: EventoRegalo = { tipo: 'regalo', usuario: 'Ana', uid: '111', giftId: '6369', nombre: 'Lion', cantidad: 1, diamantes: 0, imagen: 'leon.png' };
  function motorCq(cq?: number) {
    const motor = crearMotorActivador();
    motor.aplicarConfig({ w: 'cq', j: [{ i: 'm1', g: '5655', v: 1 }, { i: 'm2', g: '5780', v: 10 }], t: { e: 'listo', d: 60 }, ro: 1, ta: 30, tm: 0.5, cq, pr: { 6369: 100 } });
    return motor;
  }

  it('antes de activar a nadie, otro regalo no suma', () => {
    const motor = motorCq(1);
    motor.alEvento(leon);
    expect(motor.obtener().puntos).toEqual({});
  });

  it('después de activarla, cualquier regalo suyo le suma puntos y tiempo (precio del Buscador)', () => {
    const motor = motorCq(1);
    motor.alEvento({ ...ana, cantidad: 10 }); // 5 s
    motor.alEvento(leon); // 100 monedas = 50 s más
    expect(puntos(motor)).toBe(110);
    expect(motor.obtener().activas.m1).toBe(T + 55000);
    expect(motor.obtener().imagenesAprendidas.m1).toBeUndefined(); // la imagen del león no es la suya
  });

  it('si activa a otra, sus regalos pasan a esa; otra persona no suma', () => {
    const motor = motorCq(1);
    motor.alEvento(ana);
    motor.alEvento({ ...ana, giftId: '5780', nombre: 'Bouquet', diamantes: 10 });
    motor.alEvento(leon);
    expect(motor.obtener().puntos.m2).toBe(110);
    motor.alEvento({ ...leon, uid: '222', usuario: 'Bea' });
    expect(motor.obtener().puntos.m2).toBe(110);
  });

  it('sin `cq` solo cuenta el activador; con recarga de OBS se recuerda quién está con quién', () => {
    const sin = motorCq();
    sin.alEvento(ana);
    sin.alEvento(leon);
    expect(puntos(sin)).toBe(1);
    localStorage.clear();
    const antes = motorCq(1);
    antes.alEvento(ana);
    const despues = motorCq(1);
    despues.alEvento(leon);
    expect(despues.obtener().puntos.m1).toBe(101);
  });
});

describe('activador una a la vez (`ut`): las demás esperan turno', () => {
  const dos = { ti: '', ro: 7, s: 0, t: { e: 'corre', d: 600, fin: T + 600000 } as RelojRonda, ta: 30, tm: 0.5, ut: 1, j: [
    { i: 'a', n: 'Tenshi', g: '1', gn: 'Uno', v: 10 },
    { i: 'b', n: 'Bea', g: '2', gn: 'Dos', v: 10 },
    { i: 'c', n: 'Cami', g: '3', gn: 'Tres', v: 10 },
  ] } satisfies ConfigActivador;
  const regalo = (g: string, diamantes = 10, usuario = 'X'): EventoRegalo => ({ tipo: 'regalo', usuario, giftId: g, nombre: '', cantidad: 1, diamantes, imagen: '' });
  const nuevo = (cfg: ConfigActivador = dos) => { const m = crearMotorActivador(); m.aplicarConfig(cfg); return m; };

  it('si Tenshi está encendida, Bea suma puntos pero espera en fila con su tiempo', () => {
    const m = nuevo();
    m.alEvento(regalo('1')); // Tenshi: 10 monedas × 0,5 = 5 s
    m.alEvento(regalo('2', 20)); // Bea: 10 s, en espera
    const e = m.obtener();
    expect(e.activas).toEqual({ a: T + 5000 });
    expect(e.fila).toEqual(['b']);
    expect(e.espera.b).toBe(10000);
    expect(e.puntos.b).toBe(20);
  });

  it('la encendida sigue sumando tiempo y las de la fila juntan el suyo, en orden de llegada', () => {
    const m = nuevo();
    m.alEvento(regalo('1'));
    m.alEvento(regalo('3'));
    m.alEvento(regalo('2'));
    m.alEvento(regalo('3', 20));
    m.alEvento(regalo('1', 20)); // Tenshi: 5 s + 10 s
    const e = m.obtener();
    expect(e.activas.a).toBe(T + 15000);
    expect(e.fila).toEqual(['c', 'b']);
    expect(e.espera).toEqual({ c: 15000, b: 5000 });
  });

  it('cuando se apaga, sale la primera de la fila sin huecos, y después la siguiente', () => {
    const m = nuevo();
    m.alEvento(regalo('1'));
    m.alEvento(regalo('2', 20));
    m.alEvento(regalo('3'));
    vi.setSystemTime(T + 5200);
    m.alTic();
    expect(m.obtener().activas.b).toBe(T + 5000 + 10000);
    expect(m.obtener().fila).toEqual(['c']);
    vi.setSystemTime(T + 15100);
    m.alTic();
    expect(m.obtener().activas.c).toBe(T + 15000 + 5000);
    expect(m.obtener().fila).toEqual([]);
  });

  it('sin nadie encendida, el regalo la enciende al instante; la fila se guarda si OBS recarga', () => {
    const m = nuevo();
    m.alEvento(regalo('2'));
    expect(m.obtener().activas.b).toBe(T + 5000);
    m.alEvento(regalo('1'));
    const otro = nuevo();
    expect(otro.obtener().fila).toEqual(['a']);
    expect(otro.obtener().espera.a).toBe(5000);
  });

  it('sin `ut` todas a la vez, como siempre; `oi` y `gi` llegan al estado', () => {
    const m = nuevo({ ...dos, ut: 0, oi: 0.8, gi: 0 });
    m.alEvento(regalo('1'));
    m.alEvento(regalo('2'));
    const e = m.obtener();
    expect(Object.keys(e.activas).sort()).toEqual(['a', 'b']);
    expect(e.fila).toEqual([]);
    expect(e.opacidadInactiva).toBe(0.8);
    expect(e.inactivasGris).toBe(false);
    expect(nuevo({ ...dos, oi: 5 }).obtener().opacidadInactiva).toBe(1);
  });
});

describe('donantes: cada uno se ve el tiempo que aportó', () => {
  const j = [{ i: 'a', g: '1', v: 1 }, { i: 'b', g: '2', v: 1 }];
  const nuevo = (extra: Partial<ConfigActivador> = {}) => {
    const m = crearMotorActivador();
    m.aplicarConfig({ w: 'don', j, t: { e: 'listo', d: 60 }, ro: 1, s: 0, ta: 30, tm: 0.5, ...extra });
    return m;
  };
  const dona = (uid: string, g: string, diamantes: number): EventoRegalo =>
    ({ tipo: 'regalo', uid, usuario: uid, foto: `https://x.com/${uid}.jpg`, giftId: g, nombre: '', cantidad: 1, diamantes, imagen: '' });
  const ven = (m: ReturnType<typeof nuevo>, id = 'a') => donantesVisibles(m.obtener().donantes[id], Date.now()).map((d) => d.clave);

  it('10 monedas = 5 s a la vista; otro regalo suyo se suma', () => {
    const m = nuevo();
    m.alEvento(dona('leo', '1', 20)); // 10 s
    m.alEvento(dona('eva', '1', 10)); // 5 s
    expect(ven(m)).toEqual(['leo', 'eva']);
    expect(m.obtener().donantes.a?.[0]?.foto).toBe('https://x.com/leo.jpg');
    vi.setSystemTime(T + 5000);
    expect(ven(m)).toEqual(['leo']);
    m.alEvento(dona('leo', '1', 10)); // le quedaban 5 s + 5 s
    vi.setSystemTime(T + 14999);
    expect(ven(m)).toEqual(['leo']);
    vi.setSystemTime(T + 15000);
    expect(ven(m)).toEqual([]);
  });

  it('como mínimo se ve 3 s, aunque ella ya se haya apagado, sin inflar los combos en partes', () => {
    const m = nuevo();
    m.alEvento(dona('leo', '1', 1)); // 0,5 s
    expect(m.obtener().activas.a).toBe(T + 500);
    vi.setSystemTime(T + 2999);
    expect(ven(m)).toEqual(['leo']);
    vi.setSystemTime(T + 3000);
    expect(ven(m)).toEqual([]);
    m.alEvento(dona('eva', '1', 1));
    m.alEvento(dona('eva', '1', 1));
    expect(m.obtener().donantes.a?.[0]?.fin).toBe(T + 6000);
  });

  it('con tiempo fijo, cada regalo suyo vuelve a empezar', () => {
    const m = nuevo({ tm: undefined });
    m.alEvento(dona('leo', '1', 1));
    vi.setSystemTime(T + 20000);
    m.alEvento(dona('leo', '1', 1));
    expect(m.obtener().donantes.a?.[0]?.fin).toBe(T + 50000);
  });

  it('una a la vez: el tiempo del donante espera con su bailarina y corre al encenderse', () => {
    const m = nuevo({ ut: 1 });
    m.alEvento(dona('leo', '1', 10)); // a: 5 s
    m.alEvento(dona('eva', '2', 20)); // b: 10 s, en fila
    expect(ven(m, 'b')).toEqual([]);
    vi.setSystemTime(T + 5100);
    m.alTic();
    expect(ven(m, 'b')).toEqual(['eva']);
    expect(m.obtener().donantes.b?.[0]?.fin).toBe(T + 15000);
  });

  it('se recuerdan si OBS recarga, y la ronda nueva los borra', () => {
    nuevo().alEvento(dona('leo', '1', 20));
    expect(ven(nuevo())).toEqual(['leo']);
    expect(ven(nuevo({ ro: 2 }))).toEqual([]);
  });
});
