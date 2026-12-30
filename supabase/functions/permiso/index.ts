// =============================================================================
// supabase/functions/permiso — Permisos temporales para conectarse a Euler Stream
//
// La clave de Euler vive aquí, como secreto de Supabase, y nunca sale. Quien se quiere conectar
// al LIVE pide un permiso (JWT) que dura 60 s, vale para UNA conexión y solo para una cuenta:
//   Widget  { widget, codigo }   → el código va en su URL y se puede anular (supabase/acceso.sql);
//                                  la cuenta es la que guardó el panel, no la que diga el widget
//   Panel   { panel, usuario }   → `panel` es el secreto del panel (nunca va en una URL)
// Respuesta: { jwt, usuario } o { codigo, mensaje } con el error (los lee src/nucleo/permiso.ts).
//
// Secretos (Dashboard → Edge Functions → Secrets):
//   EULER_API_KEY      la clave de Euler Stream
//   EULER_ACCOUNT_ID   el número de cuenta de Euler (está en su dashboard)
//   PANEL_AUTORIZADO   (opcional) huellas de paneles SIN cuenta, separadas por comas.
// Quién puede pedir: los paneles de una cuenta autorizada (supabase/cuentas.sql: basta con iniciar
// sesión) y los de PANEL_AUTORIZADO. Sin este control, cualquiera podría crear un widget y gastar los
// límites de Euler.
// Las demás variables (SUPABASE_URL y la clave de servicio) las pone Supabase.
//
// Se despliega SIN «Verify JWT»: la función comprueba ella misma quién pide. Todo en un archivo
// para poder pegarlo en el editor del Dashboard. Pruebas: pruebas/unidad/permiso-funcion.test.ts
// =============================================================================

declare const Deno: { env: { get(n: string): string | undefined }; serve(fn: (r: Request) => Promise<Response>): void } | undefined;

type Entorno = (nombre: string) => string | undefined;

const DURACION_S = 60;
const CABECERAS = {
  'Access-Control-Allow-Origin': '*', // sin cookies: lo que autoriza es el código o el secreto
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};

const responder = (estado: number, datos: unknown): Response =>
  new Response(JSON.stringify(datos), { status: estado, headers: { ...CABECERAS, 'Content-Type': 'application/json' } });
const fallo = (estado: number, codigo: string, mensaje: string): Response => responder(estado, { codigo, mensaje });

async function huella(texto: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const texto = (v: unknown, maximo: number): string => (typeof v === 'string' && v.length <= maximo ? v.trim() : '');
const cuenta = (v: unknown): string => texto(v, 60).replace(/^@/, '').toLowerCase();

/** Cabeceras para llamar a la base con la clave de servicio (la nueva, sb_secret_…, no va en Authorization). */
function cabecerasServicio(entorno: Entorno): Record<string, string> | null {
  try {
    const nueva = JSON.parse(entorno('SUPABASE_SECRET_KEYS') || '{}').default;
    if (nueva) return { apikey: String(nueva) };
  } catch {
    // Sin el diccionario de claves nuevas: se usa la de siempre.
  }
  const vieja = entorno('SUPABASE_SERVICE_ROLE_KEY');
  return vieja ? { apikey: vieja, Authorization: `Bearer ${vieja}` } : null;
}

/** Llama a una función de la base con la clave de servicio. */
async function consultar(funcion: string, datos: unknown, entorno: Entorno, pedir: typeof fetch): Promise<unknown> {
  const servicio = cabecerasServicio(entorno);
  if (!servicio) throw new Error('la función no tiene la clave de servicio de Supabase');
  const r = await pedir(`${entorno('SUPABASE_URL')}/rest/v1/rpc/${funcion}`, {
    method: 'POST',
    headers: { ...servicio, 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });
  if (r.status === 404 && funcion === 'cuenta_autorizada') return false; // sin cuentas.sql: solo PANEL_AUTORIZADO
  if (!r.ok) throw new Error(`${funcion} respondió ${r.status}`);
  return r.json();
}

export async function atender(req: Request, entorno: Entorno, pedir: typeof fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS });
  if (req.method !== 'POST') return fallo(405, 'metodo', 'Solo POST');

  const clave = (entorno('EULER_API_KEY') || '').trim();
  const cuentaEuler = (entorno('EULER_ACCOUNT_ID') || '').trim();
  const autorizados = (entorno('PANEL_AUTORIZADO') || '').toLowerCase().split(',').map((h) => h.trim()).filter(Boolean);
  if (!clave || !cuentaEuler) {
    return fallo(503, 'sin_configurar', 'Faltan secretos de la función: EULER_API_KEY o EULER_ACCOUNT_ID');
  }

  let datos: Record<string, unknown>;
  try {
    datos = Object(await req.json());
  } catch {
    return fallo(400, 'datos', 'Petición inválida');
  }

  // Quién pide y para qué cuenta.
  let usuario: string;
  let panel: string;
  const secreto = texto(datos.panel, 128);
  if (secreto) {
    panel = await huella(secreto);
    usuario = cuenta(datos.usuario);
  } else {
    const widget = texto(datos.widget, 64);
    const codigo = texto(datos.codigo, 64);
    if (!widget || !codigo) return fallo(400, 'datos', 'Faltan el widget y su código');
    let acceso: { usuario?: string; panel?: string } | null;
    try {
      acceso = await consultar('validar_acceso', { p_id: widget, p_huella: await huella(codigo) }, entorno, pedir) as typeof acceso;
    } catch (error) {
      console.error('No se pudo validar el código:', (error as Error).message);
      return fallo(502, 'base', 'No se pudo consultar la base de datos');
    }
    if (!acceso) return fallo(401, 'anulado', 'El código de este widget no existe o se anuló');
    panel = String(acceso.panel || '');
    usuario = cuenta(acceso.usuario);
  }
  if (!autorizados.includes(panel)) {
    try {
      if (await consultar('cuenta_autorizada', { p_huella: panel }, entorno, pedir) !== true) {
        return fallo(403, 'no_autorizado', 'Este panel no está autorizado');
      }
    } catch (error) {
      console.error('No se pudo comprobar la cuenta:', (error as Error).message);
      return fallo(502, 'base', 'No se pudo consultar la base de datos');
    }
  }
  if (!/^[\w.]{1,40}$/.test(usuario)) return fallo(400, 'usuario', 'Falta el usuario de TikTok o no es válido');

  // El permiso (https://www.eulerstream.com/docs/api/client-sdks/websocket-sdk/jwt-auth).
  try {
    const r = await pedir(`https://api.eulerstream.com/accounts/${encodeURIComponent(cuentaEuler)}/jwt/create`, {
      method: 'POST',
      headers: { 'x-api-key': clave, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        metadata: { version: 'v2', expireAfter: DURACION_S },
        api: { enabled: false },
        websockets: { enabled: true, config: { allowedChannels: { tiktok: [usuario] }, maxWebSockets: 1 } },
      }),
    });
    const respuesta = await r.json().catch(() => ({})) as { token?: string; message?: string };
    if (r.ok && respuesta.token) return responder(200, { jwt: respuesta.token, usuario });
    console.error(`Euler respondió ${r.status}: ${respuesta.message || 'sin detalle'}`);
    if (r.status === 429) return fallo(429, 'limite', 'Euler Stream: límite de solicitudes alcanzado');
    if (r.status === 401 || r.status === 403 || r.status === 404) {
      return fallo(502, 'euler_clave', 'Euler Stream no aceptó la clave o el número de cuenta');
    }
    return fallo(502, 'euler', 'Euler Stream no pudo crear el permiso');
  } catch (error) {
    console.error('No se pudo hablar con Euler:', (error as Error).message);
    return fallo(502, 'euler', 'No se pudo hablar con Euler Stream');
  }
}

if (typeof Deno !== 'undefined') {
  const { env } = Deno;
  Deno.serve((req) => atender(req, (nombre) => env.get(nombre)));
}
