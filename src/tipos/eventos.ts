// =============================================================================
// tipos/eventos.ts — Eventos del LIVE
//
// Euler Stream entrega los mensajes de TikTok tal cual (WebcastGiftMessage, WebcastLikeMessage…).
// src/nucleo/eventos.ts y src/nucleo/rastreadorRegalos.ts los convierten en estos eventos
// normalizados: los widgets y el panel SOLO conocen esta forma. Si mañana cambia la fuente de
// datos, solo cambian esos dos archivos.
//
// Ojo: TikTok no siempre manda los detalles del regalo (giftDetails). Cuando los manda, `nombre`
// llega en inglés ("Rose"); cuando no, llega vacío y `diamantes` en 0. El `giftId` sí llega
// siempre, por eso todo se identifica por él.
// Secciones: 1. Eventos normalizados · 2. Mensajes crudos de Euler Stream
// =============================================================================


// -----------------------------------------------------------------------------
// 1. Eventos normalizados
// -----------------------------------------------------------------------------

/**
 * La foto de perfil y el @ de quien manda el evento (2026-12-18, para el Show por rondas: burbujas,
 * MVP y la lista de ocultos). Los agrega nucleo/euler.ts SOLO si TikTok los manda (y el @, solo
 * con el id de la cuenta): el Duelo VS usa la foto (burbujas de quienes apoyan);
 * los demás widgets no los usan.
 */
export interface PerfilEvento {
  /** Foto de perfil (https). */
  foto?: string;
  /** El @ de la cuenta, sin @. */
  cuenta?: string;
}

/** Un regalo, ya contado una sola vez (ver crearRastreadorRegalos). */
export interface EventoRegalo extends PerfilEvento {
  tipo: 'regalo';
  usuario: string;
  /** Id de la cuenta de TikTok: no cambia aunque la persona cambie su apodo. Las pruebas del panel no lo traen. */
  uid?: string;
  /** Llega a veces como número y a veces como texto: siempre se guarda como texto. */
  giftId: string;
  /** Nombre en inglés, o '' si TikTok no lo mandó. */
  nombre: string;
  cantidad: number;
  /** Precio en monedas, o 0 si TikTok no lo mandó. */
  diamantes: number;
  imagen: string;
}

/** Likes. `cantidad` = lo que subió el total de TikTok (ver crearContadorLikes); `propios` = los de esta persona. */
export interface EventoLike extends PerfilEvento {
  tipo: 'like';
  usuario: string;
  /** Id de la cuenta de TikTok (si viene): el mismo `uid` de sus regalos. */
  uid?: string;
  cantidad: number;
  total: number;
  propios: number;
}

export interface EventoFollow {
  tipo: 'follow';
  usuario: string;
}

export interface EventoShare {
  tipo: 'share';
  usuario: string;
}

export interface EventoChat extends PerfilEvento {
  tipo: 'chat';
  usuario: string;
  /** Id de la cuenta de TikTok (si viene): el mismo `uid` de sus regalos. */
  uid?: string;
  texto: string;
}

export interface EventoEspectadores {
  tipo: 'espectadores';
  cantidad: number;
}

export type EventoLive =
  | EventoRegalo
  | EventoLike
  | EventoFollow
  | EventoShare
  | EventoChat
  | EventoEspectadores;

export type TipoEvento = EventoLive['tipo'];


// -----------------------------------------------------------------------------
// 2. Mensajes crudos de Euler Stream (solo lo que se usa; todo es opcional porque TikTok
//    no siempre manda todos los campos)
// -----------------------------------------------------------------------------

export interface UsuarioEuler {
  userId?: string | number;
  uniqueId?: string;
  nickname?: string;
  profilePicture?: ImagenEuler;
}

export interface ImagenEuler {
  url?: string[];
  urlList?: string[];
}

export interface DetallesRegaloEuler {
  giftName?: string;
  diamondCount?: number | string;
  giftType?: number;
  giftImage?: ImagenEuler;
}

/** WebcastGiftMessage.data */
export interface DatosRegaloEuler {
  user?: UsuarioEuler;
  giftId?: string | number;
  repeatCount?: number | string;
  repeatEnd?: number | boolean;
  groupId?: string | number;
  giftDetails?: DetallesRegaloEuler;
}

/** data de los demás mensajes (likes, social, chat, espectadores). */
export interface DatosEuler extends DatosRegaloEuler {
  likeCount?: number | string;
  totalLikeCount?: number | string;
  comment?: string;
  viewerCount?: number | string;
  common?: { displayText?: { key?: string; displayType?: string } };
}

/** Un mensaje del WebSocket: { type, data }. Euler suele agruparlos en { messages: [...] }. */
export interface MensajeEuler {
  type?: string;
  data?: DatosEuler | null;
}
