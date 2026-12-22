// Pruebas del adaptador (node --test): los mensajes con la forma de tiktok-live-proto v3 deben
// quedar con la forma de Euler Stream que leen src/nucleo/eventos.ts y rastreadorRegalos.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adaptar, paquete } from './adaptar.mjs';

const usuarioV3 = {
  id: '7418051177310848005',
  displayId: 'ana.baila',
  nickname: 'Ana ✨',
  avatarThumb: { urlList: ['https://p16.tiktokcdn.com/a.webp', 'https://p19.tiktokcdn.com/a.webp'] },
};
const usuarioEuler = {
  userId: '7418051177310848005',
  uniqueId: 'ana.baila',
  nickname: 'Ana ✨',
  profilePicture: { url: ['https://p16.tiktokcdn.com/a.webp', 'https://p19.tiktokcdn.com/a.webp'] },
};

test('regalo en combo: giftId, cantidad, fin de racha, grupo y detalles', () => {
  const m = adaptar('WebcastGiftMessage', {
    giftId: '5655', repeatCount: 7, repeatEnd: 1, groupId: '1797', user: usuarioV3,
    gift: { id: '5655', name: 'Rose', diamondCount: 1, type: 1, image: { urlList: ['https://x/rosa.png'] } },
  });
  assert.deepEqual(m, {
    type: 'WebcastGiftMessage',
    data: {
      user: usuarioEuler, giftId: '5655', repeatCount: 7, repeatEnd: 1, groupId: '1797',
      giftDetails: { giftName: 'Rose', diamondCount: 1, giftType: 1, giftImage: { url: ['https://x/rosa.png'] } },
    },
  });
});

test('regalo con tipo 0 (TikTok no lo dijo): no se inventa el tipo', () => {
  const m = adaptar('WebcastGiftMessage', { giftId: 17490, repeatCount: 1, repeatEnd: 0, gift: { name: 'Capybara', diamondCount: 99, type: 0 } });
  assert.equal(m.data.giftDetails.giftType, undefined);
  assert.equal(m.data.giftId, '17490');
});

test('regalo sin `gift`: sin giftDetails (igual que suele llegar de Euler)', () => {
  const m = adaptar('WebcastGiftMessage', { giftId: '5655', repeatCount: 2, repeatEnd: 0, user: usuarioV3 });
  assert.equal(m.data.giftDetails, undefined);
});

test('like: count → likeCount, total (texto) → totalLikeCount', () => {
  assert.deepEqual(adaptar('WebcastLikeMessage', { count: 15, total: '13000', user: usuarioV3 }), {
    type: 'WebcastLikeMessage', data: { user: usuarioEuler, likeCount: 15, totalLikeCount: 13000 },
  });
});

test('seguir / compartir: conserva la clave del texto', () => {
  const m = adaptar('WebcastSocialMessage', { user: usuarioV3, common: { displayText: { key: 'pm_main_follow_message_viewer_2', defaultPattern: '…' } } });
  assert.deepEqual(m.data.common, { displayText: { key: 'pm_main_follow_message_viewer_2' } });
});

test('chat: content → comment', () => {
  assert.equal(adaptar('WebcastChatMessage', { user: usuarioV3, content: 'hola 3' }).data.comment, 'hola 3');
});

test('espectadores: total → viewerCount', () => {
  assert.deepEqual(adaptar('WebcastRoomUserSeqMessage', { total: '897', totalUser: '5000' }), {
    type: 'WebcastRoomUserSeqMessage', data: { viewerCount: 897 },
  });
});

test('otros tipos: solo el usuario, o nada si no trae', () => {
  assert.deepEqual(adaptar('WebcastMemberMessage', { user: usuarioV3, action: 1 }), { type: 'WebcastMemberMessage', data: { user: usuarioEuler } });
  assert.equal(adaptar('WebcastRoomMessage', { content: 'aviso' }), null);
  assert.equal(adaptar('', {}), null);
});

test('usuario sin id (id "0") ni foto', () => {
  assert.deepEqual(adaptar('WebcastChatMessage', { user: { id: '0', nickname: 'X' }, content: '' }).data.user, { nickname: 'X' });
});

test('paquete: { messages } y números grandes como texto', () => {
  assert.equal(paquete([{ type: 't', data: { n: 12n } }]), '{"messages":[{"type":"t","data":{"n":"12"}}]}');
});
