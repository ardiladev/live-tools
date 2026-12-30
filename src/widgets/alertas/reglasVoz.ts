// =============================================================================
// widgets/alertas/reglasVoz.ts — Qué mensajes del chat se leen en voz alta (sin React ni audio)
//
// Configuración (clave `vz`, solo si está encendida): { v: nombre de la voz, r: velocidad,
// vo: volumen (0 a 1), n: decir quién escribe (1/0), p: solo mensajes que empiecen así,
// mx: máximo de letras, bl: palabras bloqueadas }.
// Nunca se leen los mensajes que son solo números (en las competencias, el chat se une a un equipo
// escribiendo «3») ni los que son solo emojis o enlaces.
// =============================================================================

import type { AjustesHabla } from '../../nucleo/voz';

export interface ConfigVoz {
  v?: string;
  r?: number;
  vo?: number;
  n?: number;
  p?: string;
  mx?: number;
  bl?: string[];
}

export interface AjustesVoz extends AjustesHabla {
  conNombre: boolean;
  prefijo: string;
  maximo: number;
  bloqueadas: string[];
}

const entre = (valor: unknown, min: number, max: number, porDefecto: number): number => {
  const n = Number(valor);
  return valor === undefined || valor === null || !Number.isFinite(n) ? porDefecto : Math.min(max, Math.max(min, n));
};

/** Sin mayúsculas ni tildes, para comparar. */
const plano = (texto: string): string => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function normalizarVoz(vz: ConfigVoz | undefined): AjustesVoz | null {
  if (!vz || typeof vz !== 'object') return null;
  return {
    voz: String(vz.v ?? ''),
    velocidad: entre(vz.r, 0.5, 2, 1),
    volumen: entre(vz.vo, 0, 1, 1),
    conNombre: vz.n !== 0,
    prefijo: String(vz.p ?? '').trim(),
    maximo: entre(vz.mx, 20, 300, 120),
    bloqueadas: (Array.isArray(vz.bl) ? vz.bl : []).map((b) => plano(String(b)).trim()).filter(Boolean),
  };
}

/** Quita enlaces y emojis, junta espacios y acorta las letras repetidas («holaaaaaa» → «holaaa»). */
const limpiar = (texto: string): string => texto
  .replace(/(https?:\/\/|www\.)\S+/gi, ' ')
  .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}\u200D\uFE0F\u20E3]/gu, ' ')
  .replace(/([^\d\s])\1{3,}/gu, '$1$1$1')
  .replace(/\s+/g, ' ')
  .trim();

/** ¿Trae una palabra (o frase) bloqueada? Por palabra completa: «ano» no bloquea «verano». */
function tieneBloqueada(texto: string, bloqueadas: readonly string[]): boolean {
  const palabras = ` ${plano(texto).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  return bloqueadas.some((b) => palabras.includes(` ${b.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `));
}

/** Lo que se dice por este mensaje, o '' si no se lee. */
export function textoParaLeer(evento: { usuario: string; texto: string }, ajustes: AjustesVoz | null): string {
  if (!ajustes) return '';
  let mensaje = evento.texto.trim();
  if (ajustes.prefijo) {
    if (!mensaje.toLowerCase().startsWith(ajustes.prefijo.toLowerCase())) return '';
    mensaje = mensaje.slice(ajustes.prefijo.length);
  }
  mensaje = limpiar(mensaje);
  if (!/\p{L}/u.test(mensaje)) return '';
  const nombre = ajustes.conNombre ? limpiar(evento.usuario) : '';
  if (tieneBloqueada(`${nombre} ${mensaje}`, ajustes.bloqueadas)) return '';
  if (mensaje.length > ajustes.maximo) mensaje = mensaje.slice(0, ajustes.maximo).trim();
  return nombre ? `${nombre} dice: ${mensaje}` : mensaje;
}
