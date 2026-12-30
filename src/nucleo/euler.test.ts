// Pruebas de la conexión (nucleo/euler.ts): la fuente (Euler o puente local) y los cierres.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conectarTikTok, esDireccionPuente, esperaSinLive, PUENTE_POR_DEFECTO, servidorDe, URL_EULER } from './euler';
import { ErrorPermiso } from './permiso';

/** WebSocket falso: guarda la URL y deja disparar mensajes y cierres a mano. */
class SocketFalso {
  static ultimos: SocketFalso[] = [];
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;
  constructor(public url: string) { SocketFalso.ultimos.push(this); }
  close(): void {}
  recibir(datos: unknown): void { this.onmessage?.({ data: JSON.stringify(datos) } as MessageEvent); }
  cerrar(code: number, reason = ''): void { this.onclose?.({ code, reason } as CloseEvent); }
}

function conectar(servidor?: string) {
  const estados: Array<[boolean, string, boolean | undefined]> = [];
  const eventos: unknown[] = [];
  const conexion = conectarTikTok({
    usuario: '@bydahko', clave: 'clave', servidor,
    alEvento: (e) => eventos.push(e),
    alEstado: (ok, mensaje, final) => estados.push([ok, mensaje, final]),
    crearSocket: (url) => new SocketFalso(url) as unknown as WebSocket,
  });
  return { conexion, estados, eventos, socket: () => SocketFalso.ultimos.at(-1)! };
}

beforeEach(() => { SocketFalso.ultimos = []; vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('esDireccionPuente / servidorDe', () => {
  it('acepta ws:// y wss:// con puerto, sin ruta', () => {
    expect(esDireccionPuente('ws://127.0.0.1:21300')).toBe(true);
    expect(esDireccionPuente('wss://mi-pc.local:443/')).toBe(true);
    expect(esDireccionPuente('http://127.0.0.1:21300')).toBe(false);
    expect(esDireccionPuente('ws://127.0.0.1:21300/x?y=1')).toBe(false);
    expect(esDireccionPuente('')).toBe(false);
  });
  it('Euler si no hay fuente o es euler; el puente (o el de siempre) si es local', () => {
    expect(servidorDe({ usuario: 'a', clave: 'b' })).toBe('');
    expect(servidorDe({ fuente: 'euler', puente: 'ws://x:1' })).toBe('');
    expect(servidorDe({ fuente: 'local' })).toBe(PUENTE_POR_DEFECTO);
    expect(servidorDe({ fuente: 'local', puente: 'basura' })).toBe(PUENTE_POR_DEFECTO);
    expect(servidorDe({ fuente: 'local', puente: ' ws://192.168.1.5:21300/ ' })).toBe('ws://192.168.1.5:21300');
  });
});

describe('conectarTikTok con la fuente', () => {
  it('sin servidor va a Euler; con servidor, al puente con los mismos parámetros', () => {
    conectar();
    expect(SocketFalso.ultimos[0]!.url).toBe(`${URL_EULER}?uniqueId=bydahko&apiKey=clave`);
    conectar('ws://127.0.0.1:21300');
    expect(SocketFalso.ultimos[1]!.url).toBe('ws://127.0.0.1:21300?uniqueId=bydahko&apiKey=clave');
  });

  it('el puente entrega los eventos igual que Euler', () => {
    const { estados, eventos, socket } = conectar(PUENTE_POR_DEFECTO);
    socket().recibir({ messages: [{ type: 'roomInfo', data: { roomId: '1' } }, { type: 'WebcastChatMessage', data: { user: { userId: '9', nickname: 'Ana' }, comment: 'hola' } }] });
    expect(estados.at(-1)).toEqual([true, 'Conectado al LIVE de @bydahko', undefined]);
    expect(eventos).toEqual([{ tipo: 'chat', usuario: 'Ana', uid: '9', texto: 'hola' }]);
  });

  it('puente cerrado (1006): lo dice claro y reintenta', () => {
    const { estados } = conectar(PUENTE_POR_DEFECTO);
    SocketFalso.ultimos[0]!.cerrar(1006);
    expect(estados.at(-1)?.[1]).toMatch(/No responde el puente local/);
    expect(estados.at(-1)?.[2]).toBe(false);
    vi.advanceTimersByTime(3000);
    expect(SocketFalso.ultimos).toHaveLength(2);
  });

  it('cierre desconocido: muestra el motivo', () => {
    const { estados } = conectar(PUENTE_POR_DEFECTO);
    SocketFalso.ultimos[0]!.cerrar(1011, 'No se pudo conectar con TikTok: x');
    expect(estados.at(-1)?.[1]).toBe('Se perdió la conexión (código 1011: No se pudo conectar con TikTok: x). Reintentando…');
  });

  it('códigos nuevos: 4557 reintenta a los 30 s; 4410 se rinde', () => {
    const a = conectar();
    a.socket().cerrar(4557);
    expect(a.estados.at(-1)?.[1]).toMatch(/región/);
    vi.advanceTimersByTime(29_000);
    expect(SocketFalso.ultimos).toHaveLength(1);
    vi.advanceTimersByTime(1_000);
    expect(SocketFalso.ultimos).toHaveLength(2);
    a.conexion.cerrar();

    const b = conectar(PUENTE_POR_DEFECTO);
    b.socket().cerrar(4410);
    expect(b.estados.at(-1)?.[2]).toBe(true);
  });
});

describe('reintentos sin LIVE', () => {
  it('1 min los 10 primeros, luego 2 y luego 5; menos de 320 al día', () => {
    expect([0, 9, 10, 19, 20, 500].map(esperaSinLive)).toEqual([60000, 60000, 120000, 120000, 300000, 300000]);
    let intentos = 0;
    for (let t = 0; t < 86_400_000; t += esperaSinLive(intentos++));
    expect(intentos).toBeLessThan(320);
  });

  it('la espera crece, el mensaje la dice, y conectarse la reinicia', () => {
    const { estados, socket } = conectar();
    for (let i = 0; i < 10; i++) { socket().cerrar(4404); vi.advanceTimersByTime(60_000); }
    expect(SocketFalso.ultimos).toHaveLength(11);
    socket().cerrar(4404);
    expect(estados.at(-1)?.[1]).toBe('@bydahko no está en vivo. Reintentando en 2 min…');
    vi.advanceTimersByTime(119_000);
    expect(SocketFalso.ultimos).toHaveLength(11);
    vi.advanceTimersByTime(1_000);
    expect(SocketFalso.ultimos).toHaveLength(12);
    socket().recibir({ type: 'roomInfo' });
    socket().cerrar(4005);
    expect(estados.at(-1)?.[1]).toBe('@bydahko terminó el LIVE. Reintentando en 1 min…');
  });

  it('con el puente local sigue en 1 min (no gasta el cupo de Euler)', () => {
    const { socket } = conectar(PUENTE_POR_DEFECTO);
    for (let i = 0; i < 25; i++) { socket().cerrar(4404); vi.advanceTimersByTime(60_000); }
    expect(SocketFalso.ultimos).toHaveLength(26);
  });
});

describe('permisos temporales', () => {
  function conPermiso(pedirPermiso: () => Promise<{ jwt: string; usuario: string }>, servidor?: string) {
    const estados: Array<[string, boolean | undefined]> = [];
    const conexion = conectarTikTok({
      usuario: 'bydahko', clave: '', pedirPermiso, servidor, alEvento: () => {},
      alEstado: (_ok, mensaje, final) => estados.push([mensaje, final]),
      crearSocket: (url) => new SocketFalso(url) as unknown as WebSocket,
    });
    return { conexion, estados };
  }

  it('pide uno nuevo en cada conexión y nunca pone apiKey', async () => {
    let n = 0;
    conPermiso(async () => ({ jwt: `jwt${++n}`, usuario: 'bydahko' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(SocketFalso.ultimos[0]!.url).toBe(`${URL_EULER}?uniqueId=bydahko&jwtKey=jwt1`);
    SocketFalso.ultimos[0]!.cerrar(4404);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(SocketFalso.ultimos[1]!.url).toBe(`${URL_EULER}?uniqueId=bydahko&jwtKey=jwt2`);
  });

  it('código anulado: se rinde; fallo de red: reintenta', async () => {
    const anulado = conPermiso(async () => { throw new ErrorPermiso('anulado', true); });
    await vi.advanceTimersByTimeAsync(600_000);
    expect(anulado.estados.at(-1)).toEqual(['anulado', true]);
    expect(SocketFalso.ultimos).toHaveLength(0);

    let falla = true;
    conPermiso(async () => { if (falla) throw new ErrorPermiso('sin red'); return { jwt: 'j', usuario: 'bydahko' }; });
    await vi.advanceTimersByTimeAsync(0);
    falla = false;
    await vi.advanceTimersByTimeAsync(3000);
    expect(SocketFalso.ultimos).toHaveLength(1);
  });

  it('4401 con permiso no es definitivo; cerrar mientras se espera no abre nada; el puente no lo pide', async () => {
    const a = conPermiso(async () => ({ jwt: 'j', usuario: 'bydahko' }));
    await vi.advanceTimersByTimeAsync(0);
    SocketFalso.ultimos[0]!.cerrar(4401);
    expect(a.estados.at(-1)?.[1]).toBe(false);
    a.conexion.cerrar();

    const b = conPermiso(async () => ({ jwt: 'j', usuario: 'bydahko' }));
    b.conexion.cerrar();
    await vi.advanceTimersByTimeAsync(0);
    expect(SocketFalso.ultimos).toHaveLength(1);

    const pedir = vi.fn();
    conPermiso(pedir, PUENTE_POR_DEFECTO);
    expect(SocketFalso.ultimos[1]!.url).toBe(`${PUENTE_POR_DEFECTO}?uniqueId=bydahko`);
    expect(pedir).not.toHaveBeenCalled();
  });
});
