// =============================================================================
// puente/adaptar.mjs — Mensajes de tiktok-live-connector → la forma de Euler Stream
//
// La librería tiktok-live-connector decodifica los mensajes de TikTok con el esquema nuevo
// (tiktok-live-proto v3): el usuario trae `id`, `displayId` y `avatarThumb.urlList`; el regalo
// trae `gift`; el like trae `count` y `total`… Live Tools espera la forma de Euler Stream
// (esquema v1): `userId`, `uniqueId`, `profilePicture`, `giftDetails`, `likeCount`…
// Aquí se traduce solo lo que usa Live Tools (src/tipos/eventos.ts), para que el panel y los
// widgets no noten si los eventos vienen de Euler o de este puente.
// Secciones: 1. Piezas · 2. Mensajes · 3. Paquete para el WebSocket
// =============================================================================


// -----------------------------------------------------------------------------
// 1. Piezas
// -----------------------------------------------------------------------------

/** Una imagen de TikTok ({ urlList }) → { url: [...] }, o undefined si no trae direcciones. */
function imagen(modelo) {
  const urls = Array.isArray(modelo?.urlList) ? modelo.urlList.filter((u) => typeof u === 'string' && u) : [];
  return urls.length ? { url: urls } : undefined;
}

/** El usuario de TikTok → { userId, uniqueId, nickname, profilePicture }. */
export function usuario(u) {
  if (!u || typeof u !== 'object') return undefined;
  const fuera = {};
  const id = u.id ?? u.userId;
  if (id !== undefined && String(id) !== '0' && String(id) !== '') fuera.userId = String(id);
  const unico = u.displayId || u.uniqueId;
  if (unico) fuera.uniqueId = String(unico);
  if (u.nickname) fuera.nickname = String(u.nickname);
  const foto = imagen(u.avatarThumb) || imagen(u.avatarMedium) || imagen(u.avatarLarge);
  if (foto) fuera.profilePicture = foto;
  return fuera;
}

/** Solo lo que Live Tools lee de `common`: la clave del texto (seguir / compartir). */
function comun(c) {
  const clave = c?.displayText?.key;
  return clave ? { displayText: { key: String(clave) } } : undefined;
}

/** Quita las propiedades undefined (el JSON queda más corto). */
function limpio(objeto) {
  for (const k of Object.keys(objeto)) if (objeto[k] === undefined) delete objeto[k];
  return objeto;
}


// -----------------------------------------------------------------------------
// 2. Mensajes
// -----------------------------------------------------------------------------

/**
 * Traduce un mensaje decodificado `{ type, data }` a `{ type, data }` con la forma de Euler.
 * Los tipos que Live Tools no usa se devuelven solo con el usuario (sirve para recordar fotos)
 * o se descartan (null) si no traen usuario.
 */
export function adaptar(type, d) {
  if (!type || !d || typeof d !== 'object') return null;
  switch (type) {
    case 'WebcastGiftMessage': {
      const g = d.gift;
      const detalles = g ? limpio({
        giftName: g.name || undefined,
        diamondCount: Number(g.diamondCount) || 0,
        // 1 = regalo en combo. 0 = TikTok no lo dijo: se omite, porque el rastreador de regalos
        // cuenta al instante los que NO son combo y una rosa en racha se contaría muchas veces.
        giftType: Number(g.type) > 0 ? Number(g.type) : undefined,
        giftImage: imagen(g.image),
      }) : undefined;
      return {
        type,
        data: limpio({
          user: usuario(d.user),
          giftId: d.giftId !== undefined ? String(d.giftId) : (g?.id !== undefined ? String(g.id) : undefined),
          repeatCount: Number(d.repeatCount) || 0,
          repeatEnd: Number(d.repeatEnd) || 0,
          groupId: d.groupId !== undefined ? String(d.groupId) : undefined,
          giftDetails: detalles,
        }),
      };
    }
    case 'WebcastLikeMessage':
      return {
        type,
        data: limpio({ user: usuario(d.user), likeCount: Number(d.count) || 0, totalLikeCount: Number(d.total) || 0 }),
      };
    case 'WebcastSocialMessage':
      return { type, data: limpio({ user: usuario(d.user), common: comun(d.common) }) };
    case 'WebcastChatMessage':
      return { type, data: limpio({ user: usuario(d.user), comment: String(d.content ?? '') }) };
    case 'WebcastRoomUserSeqMessage':
      return { type, data: { viewerCount: Number(d.total) || 0 } };
    default: {
      const u = usuario(d.user);
      return u ? { type, data: { user: u } } : null;
    }
  }
}


// -----------------------------------------------------------------------------
// 3. Paquete para el WebSocket
// -----------------------------------------------------------------------------

/** `{ messages: [...] }` en texto, como lo agrupa Euler (los números grandes como texto). */
export const paquete = (mensajes) =>
  JSON.stringify({ messages: mensajes }, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
