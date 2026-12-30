// =============================================================================
// puente/puente.mjs — Puente local entre TikTok LIVE y Live Tools
//
// Para qué sirve: con Euler Stream, quien se conecta a TikTok son los servidores de Euler (con
// su IP y su región). Si TikTok oculta el LIVE en esa región (bajas de visibilidad), Euler deja
// de recibir eventos. Este puente se conecta a TikTok DESDE ESTE PC (tu IP, tu región; y, si
// quieres, con tu sesión) usando la librería tiktok-live-connector. Euler solo firma la conexión.
//
// Cómo lo usa Live Tools: el panel y los widgets se conectan a ws://127.0.0.1:21300 en lugar de
// wss://ws.eulerstream.com, con los mismos parámetros (?uniqueId=…&apiKey=…), y reciben los
// eventos con la misma forma ({ messages: [{ type, data }] }) y los mismos códigos de cierre.
// Una sola conexión con TikTok por cuenta, compartida por todos los widgets abiertos.
//
// Arranque: doble clic en «Iniciar puente.bat» (o `npm start` en esta carpeta).
// Ajustes opcionales en ajustes.json (copia de ajustes.ejemplo.json): puerto, clave, sesión, orígenes.
// Secciones: 1. Ajustes · 2. Salas (una conexión con TikTok por cuenta) · 3. Servidor WebSocket
// =============================================================================

import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  InvalidUniqueIdError, RoomIdRouteConfig, SignatureRateLimitError, TikTokLiveConnection, UserOfflineError,
} from 'tiktok-live-connector';
import { WebSocketServer } from 'ws';
import { adaptar, paquete } from './adaptar.mjs';

const VERSION = '1.0.0';

// Último recurso de la librería para hallar la sala: pedírsela a Euler. Exige un plan Business,
// así que con el plan gratuito solo agrega un error confuso. Se apaga.
RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute = true;
const AQUI = dirname(fileURLToPath(import.meta.url));


// -----------------------------------------------------------------------------
// 1. Ajustes
// -----------------------------------------------------------------------------

function leerAjustes() {
  try {
    return JSON.parse(readFileSync(join(AQUI, 'ajustes.json'), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn(`⚠ No se pudo leer ajustes.json (${error.message}). Se usan los valores por defecto.`);
    return {};
  }
}

const ajustes = leerAjustes();
const PUERTO = Number(process.env.PUERTO) || Number(ajustes.puerto) || 21300;
/** Solo se escucha en este PC: nadie de la red puede usar el puente. */
const HOST = '127.0.0.1';
/** Sesión de TikTok (opcional): las consultas a TikTok salen como esa cuenta. Nunca se envía a Euler. */
const SESION = ajustes.sessionId
  ? { cookie: { type: 'cookie', value: { sessionId: String(ajustes.sessionId), ttTargetIdc: String(ajustes.ttTargetIdc || '') } } }
  : undefined;
/**
 * Páginas que pueden usar el puente. Por defecto: el panel publicado y cualquier página de este PC
 * (pruebas). Las conexiones sin Origin (programas, no navegadores) también se aceptan.
 */
const ORIGENES = [
  'https://ardiladev.github.io',
  ...(Array.isArray(ajustes.origenes) ? ajustes.origenes.map(String) : []),
];
const origenPermitido = (origen) =>
  !origen || ORIGENES.includes(origen) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origen);

/** Clave de Euler de este PC: la que se usa si el widget no trae una (panel con la clave en Supabase). */
const CLAVE = String(ajustes.clave || '').trim();
/** Solo para pruebas (SIN_CLAVE=1): no usa la clave que manda el widget (firma anónima, con límites bajos). */
const SIN_CLAVE = process.env.SIN_CLAVE === '1';

/** Si la cuenta no está en vivo, durante este tiempo se responde «no está en vivo» sin volver a preguntar a TikTok. */
const RECUERDO_NO_EN_VIVO_MS = 30_000;
/** Cuánto se mantiene la conexión con TikTok después de que se va el último widget (recargas). */
const ESPERA_SIN_CLIENTES_MS = 15_000;

const hora = () => new Date().toLocaleTimeString('es-CO', { hour12: false });
const log = (texto) => console.log(`[${hora()}] ${texto}`);
/** El motivo de un cierre de WebSocket no puede pasar de 123 bytes. */
const motivo = (texto) => Buffer.from(String(texto)).subarray(0, 120).toString().replace(/\uFFFD+$/, '');


// -----------------------------------------------------------------------------
// 2. Salas: una conexión con TikTok por cuenta, compartida por todos los clientes
// -----------------------------------------------------------------------------

/** @type {Map<string, Sala>} */
const salas = new Map(); // se conservan (son pocas): así recuerdan «no está en vivo»

class Sala {
  constructor(usuario) {
    this.usuario = usuario;
    this.clientes = new Set();
    this.conexion = null;      // TikTokLiveConnection mientras está conectada o conectando
    this.conectada = false;
    this.roomId = '';
    this.noEnVivoHasta = 0;
    this.cierreSinClientes = undefined;
    this.pendientes = [];      // mensajes que se envían juntos en el siguiente turno
  }

  agregar(ws, clave) {
    if (!this.conexion && Date.now() < this.noEnVivoHasta) {
      ws.close(4404, 'No está en vivo');
      return;
    }
    clearTimeout(this.cierreSinClientes);
    this.clientes.add(ws);
    ws.on('close', () => this.quitar(ws));
    if (this.conectada) ws.send(paquete([{ type: 'roomInfo', data: { roomId: this.roomId, puente: VERSION } }]));
    else if (!this.conexion) this.conectar(clave);
  }

  quitar(ws) {
    this.clientes.delete(ws);
    if (this.clientes.size) return;
    clearTimeout(this.cierreSinClientes);
    this.cierreSinClientes = setTimeout(() => {
      if (this.clientes.size || !this.conexion) return;
      log(`@${this.usuario}: sin widgets abiertos, se cierra la conexión con TikTok.`);
      this.cerrar();
    }, ESPERA_SIN_CLIENTES_MS);
  }

  /** Cierra a todos los clientes con un código de Euler (ellos deciden si reintentan). */
  echarATodos(codigo, texto) {
    for (const ws of this.clientes) ws.close(codigo, motivo(texto));
    this.clientes.clear();
  }

  enviar(mensaje) {
    this.pendientes.push(mensaje);
    if (this.pendientes.length > 1) return;
    setImmediate(() => {
      const texto = paquete(this.pendientes);
      this.pendientes = [];
      for (const ws of this.clientes) if (ws.readyState === ws.OPEN) ws.send(texto);
    });
  }

  conectar(clave) {
    log(`@${this.usuario}: conectando con TikTok desde este PC…`);
    const conexion = new TikTokLiveConnection(this.usuario, {
      apiKey: (!SIN_CLAVE && (clave || CLAVE)) || undefined,
      session: SESION,
      authenticateWs: false,       // la sesión nunca se envía al servidor de firmas
      processInitialData: false,   // sin el historial reciente: evita contar dos veces al reconectar
      fetchRoomInfoOnConnect: true,
      enableExtendedGiftInfo: false,
    });
    this.conexion = conexion;

    conexion.on('decodedData', (_metodo, decodificado) => {
      const mensaje = adaptar(decodificado?.type, decodificado?.data);
      if (mensaje) this.enviar(mensaje);
    });
    conexion.on('streamEnd', () => {
      log(`@${this.usuario}: el LIVE terminó.`);
      this.noEnVivoHasta = Date.now() + RECUERDO_NO_EN_VIVO_MS;
      this.terminar(4005, 'El LIVE terminó');
    });
    conexion.on('disconnected', ({ code, reason } = {}) => {
      if (this.conexion !== conexion) return;
      log(`@${this.usuario}: TikTok cerró la conexión (${code ?? '?'} ${reason || ''}).`);
      this.terminar(4500, 'TikTok cerró la conexión');
    });
    conexion.on('error', ({ info, exception } = {}) => {
      // Los errores al conectar se informan abajo, una sola vez, al fallar connect().
      if (!this.conectada) return;
      log(`@${this.usuario}: aviso de la librería: ${info || ''} ${String(exception?.message || '').split('\n')[0]}`.trim());
    });

    conexion.connect().then((estado) => {
      if (this.conexion !== conexion) return;
      this.conectada = true;
      this.roomId = String(estado?.roomId || '');
      log(`✔ @${this.usuario}: conectado al LIVE (sala ${this.roomId}). Widgets conectados: ${this.clientes.size}.`);
      this.enviar({ type: 'roomInfo', data: { roomId: this.roomId, puente: VERSION } });
    }).catch((error) => {
      if (this.conexion !== conexion) return;
      const [codigo, texto] = cierreDeError(error);
      if (codigo === 4404) this.noEnVivoHasta = Date.now() + RECUERDO_NO_EN_VIVO_MS;
      log(`✖ @${this.usuario}: ${texto}${codigo === 1011 ? `\n${error?.message || error}` : ''}`);
      this.terminar(codigo, texto);
    });
  }

  /** Suelta la conexión con TikTok y cierra a los clientes con `codigo`. */
  terminar(codigo, texto) {
    this.cerrar();
    this.echarATodos(codigo, texto);
  }

  cerrar() {
    const conexion = this.conexion;
    this.conexion = null;
    this.conectada = false;
    this.roomId = '';
    if (conexion) conexion.disconnect().catch(() => {});
  }
}

/** El error al conectar → [código de cierre de Euler, texto]. Así el widget reintenta igual que con Euler. */
function cierreDeError(error) {
  if (error instanceof UserOfflineError) return [4404, 'No está en vivo'];
  if (error instanceof InvalidUniqueIdError) return [4400, 'Usuario de TikTok inválido'];
  if (error instanceof SignatureRateLimitError) return [4429, 'Límite de firmas de Euler alcanzado'];
  const texto = String(error?.message || '');
  // Sin LIVE, TikTok no da sala: «user_not_found» / «Failed to retrieve Room ID».
  if (/offline|isn't online|not live|user_not_found|retrieve (the )?room id/i.test(texto)) return [4404, 'No está en vivo'];
  if (/api.?key/i.test(texto) && /invalid|not valid|unauthori[sz]ed/i.test(texto)) return [4401, 'Clave de Euler inválida'];
  return [1011, `No se pudo conectar con TikTok: ${texto.split('\n')[0]}`];
}


// -----------------------------------------------------------------------------
// 3. Servidor WebSocket
// -----------------------------------------------------------------------------

const servidor = createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(`Puente local de Live Tools ${VERSION}: funcionando. Déjalo abierto mientras transmites.\n`);
});
const wss = new WebSocketServer({ server: servidor });

wss.on('connection', (ws, req) => {
  const origen = req.headers.origin;
  if (!origenPermitido(origen)) {
    log(`Rechazada una conexión de ${origen} (no está en la lista de orígenes).`);
    ws.close(4410, 'Esta página no puede usar el puente (origen no permitido)');
    return;
  }
  const parametros = new URL(req.url || '/', 'http://puente').searchParams;

  // Prueba desde el panel («Probar puente»): responde quién es y cierra.
  if (parametros.get('estado') === '1') {
    ws.send(JSON.stringify({ puente: { version: VERSION, sesion: Boolean(SESION), salas: [...salas.keys()] } }));
    ws.close(1000, 'ok');
    return;
  }

  const usuario = String(parametros.get('uniqueId') || '').replace(/^@/, '').trim().toLowerCase();
  if (!/^[\w.]{1,40}$/.test(usuario)) {
    ws.close(4400, 'Usuario de TikTok inválido');
    return;
  }
  let sala = salas.get(usuario);
  if (!sala) {
    sala = new Sala(usuario);
    salas.set(usuario, sala);
  }
  sala.agregar(ws, String(parametros.get('apiKey') || ''));
});

servidor.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`\n✖ El puerto ${PUERTO} ya está en uso: ¿el puente ya está abierto en otra ventana?\n`);
  } else {
    console.error('\n✖ No se pudo abrir el puente:', error.message, '\n');
  }
  process.exit(1);
});

servidor.listen(PUERTO, HOST, () => {
  console.log('');
  console.log(`  Puente local de Live Tools ${VERSION}`);
  console.log(`  Dirección para el panel:  ws://${HOST}:${PUERTO}`);
  console.log(`  Sesión de TikTok:         ${SESION ? 'sí (ajustes.json)' : 'no (anónimo)'}`);
  console.log('  Deja esta ventana abierta mientras transmites. Para cerrar: Ctrl+C o cerrar la ventana.');
  console.log('');
});

function apagar() {
  log('Cerrando el puente…');
  for (const sala of salas.values()) sala.terminar(1001, 'El puente se cerró');
  wss.close();
  servidor.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', apagar);
process.on('SIGTERM', apagar);
