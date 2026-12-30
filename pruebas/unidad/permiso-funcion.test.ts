// La función de Supabase que entrega los permisos de Euler (supabase/functions/permiso), sin red.

import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { atender } from '../../supabase/functions/permiso/index';

const sha = (t: string) => createHash('sha256').update(t).digest('hex');
const SECRETO = 'secreto-del-panel-de-jhon';
const CODIGO = 'codigo-del-widget-1234';
const SECRETOS: Record<string, string> = {
  EULER_API_KEY: 'CLAVE-DE-EULER', EULER_ACCOUNT_ID: '77', PANEL_AUTORIZADO: `otra, ${sha(SECRETO)}`,
  SUPABASE_URL: 'https://base.test', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}',
};

/** Supabase y Euler simulados: el widget «w-jhon» es del panel autorizado; «w-ajeno», de otro. */
function red(euler: () => Response = () => Response.json({ code: 200, token: 'JWT' }), cuentas: () => Response = () => Response.json(false)) {
  return vi.fn(async (url: RequestInfo | URL, o?: RequestInit) => {
    const datos = JSON.parse(String(o?.body));
    if (String(url).includes('validar_acceso')) {
      if (datos.p_huella !== sha(CODIGO)) return Response.json(null);
      return Response.json({ usuario: '@ByDahko', panel: sha(datos.p_id === 'w-jhon' ? SECRETO : 'otro-secreto') });
    }
    if (String(url).includes('cuenta_autorizada')) return cuentas();
    return euler();
  });
}
async function pedir(datos: unknown, fetchFalso = red(), secretos = SECRETOS) {
  const r = await atender(new Request('https://f.test', { method: 'POST', body: JSON.stringify(datos) }), (n) => secretos[n], fetchFalso as unknown as typeof fetch);
  const texto = await r.text();
  expect(texto).not.toContain('CLAVE-DE-EULER');
  expect(texto).not.toContain(SECRETO);
  return { estado: r.status, datos: JSON.parse(texto), llamadas: fetchFalso.mock.calls };
}

describe('función permiso', () => {
  it('widget con su código: permiso de 60 s, una conexión y solo la cuenta guardada', async () => {
    const r = await pedir({ widget: 'w-jhon', codigo: CODIGO, usuario: 'otra_cuenta' });
    expect(r).toMatchObject({ estado: 200, datos: { jwt: 'JWT', usuario: 'bydahko' } });
    const [url, opciones] = r.llamadas[1]!;
    expect(url).toBe('https://api.eulerstream.com/accounts/77/jwt/create');
    expect((opciones!.headers as Record<string, string>)['x-api-key']).toBe('CLAVE-DE-EULER');
    expect(JSON.parse(String(opciones!.body))).toEqual({
      metadata: { version: 'v2', expireAfter: 60 }, api: { enabled: false },
      websockets: { enabled: true, config: { allowedChannels: { tiktok: ['bydahko'] }, maxWebSockets: 1 } },
    });
  });

  it('código anulado, widget de otro panel o panel ajeno: no llega a Euler', async () => {
    const anulado = await pedir({ widget: 'w-jhon', codigo: 'codigo-viejo' });
    expect([anulado.estado, anulado.datos.codigo, anulado.llamadas.length]).toEqual([401, 'anulado', 1]);
    const ajeno = await pedir({ widget: 'w-ajeno', codigo: CODIGO });
    expect([ajeno.estado, ajeno.datos.codigo, ajeno.llamadas.length]).toEqual([403, 'no_autorizado', 2]);
    const panel = await pedir({ panel: 'cualquiera', usuario: 'bydahko' });
    expect([panel.estado, panel.llamadas.length]).toEqual([403, 1]);
  });

  it('una cuenta autorizada basta, sin PANEL_AUTORIZADO: el panel y sus widgets', async () => {
    const sin = { ...SECRETOS, PANEL_AUTORIZADO: '' };
    const si = () => red(undefined, () => Response.json(true));
    const panel = await pedir({ panel: 'secreto-de-la-cuenta', usuario: 'ana' }, si(), sin);
    expect(panel).toMatchObject({ estado: 200, datos: { jwt: 'JWT', usuario: 'ana' } });
    expect(JSON.parse(String(panel.llamadas[0]![1]!.body))).toEqual({ p_huella: sha('secreto-de-la-cuenta') });
    expect((await pedir({ widget: 'w-ajeno', codigo: CODIGO }, si(), sin)).estado).toBe(200);
  });

  it('sin cuentas.sql instalado no autoriza; si la base falla, lo dice', async () => {
    const con = (status: number) => pedir({ panel: 'x', usuario: 'ana' }, red(undefined, () => Response.json({}, { status })));
    expect((await con(404)).datos.codigo).toBe('no_autorizado');
    expect((await con(500)).datos.codigo).toBe('base');
  });

  it('el panel autorizado, sin pasar por la base; usuario inválido, no', async () => {
    expect((await pedir({ panel: SECRETO, usuario: '@ByDahko' })).datos).toEqual({ jwt: 'JWT', usuario: 'bydahko' });
    expect((await pedir({ panel: SECRETO, usuario: '' })).datos.codigo).toBe('usuario');
  });

  it('faltan secretos, datos o Euler falla: lo dice con su código', async () => {
    expect((await pedir({ panel: SECRETO }, red(), { ...SECRETOS, EULER_API_KEY: '' })).datos.codigo).toBe('sin_configurar');
    expect((await pedir(null)).datos.codigo).toBe('datos');
    const con = (status: number) => pedir({ panel: SECRETO, usuario: 'a' }, red(() => Response.json({ message: 'x' }, { status })));
    expect((await con(401)).datos.codigo).toBe('euler_clave');
    expect((await con(429)).datos.codigo).toBe('limite');
    expect((await con(500)).datos.codigo).toBe('euler');
  });

  it('responde a la consulta previa del navegador (CORS)', async () => {
    const r = await atender(new Request('https://f.test', { method: 'OPTIONS' }), () => undefined);
    expect(r.status).toBe(204);
    expect(r.headers.get('Access-Control-Allow-Headers')).toContain('apikey');
  });
});
